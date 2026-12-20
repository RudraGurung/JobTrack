import JobApplication, { APPLICATION_STATUSES } from '../models/JobApplication.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const STATS_WINDOW_DAYS = 14;
const EXCLUDED_ACTION_STATUSES = new Set(['rejected', 'withdrawn']);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const createJob = asyncHandler(async (req, res) => {
  const job = await JobApplication.create({
    ...req.validatedBody,
    user: req.user._id,
  });

  res.status(201).json({
    success: true,
    data: job,
  });
});

export const listJobs = asyncHandler(async (req, res) => {
  const { status, jobType, location, search, sort, page, limit } = req.validatedQuery;

  const filter = { user: req.user._id };

  if (status) {
    filter.status = status;
  }

  if (jobType) {
    filter.jobType = jobType;
  }

  if (location) {
    filter.location = new RegExp(escapeRegex(location), 'i');
  }

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: pattern }, { position: pattern }];
  }

  const skip = (page - 1) * limit;

  const [jobs, total] = await Promise.all([
    JobApplication.find(filter).sort(sort).skip(skip).limit(limit),
    JobApplication.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: jobs,
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  });
});

export const getUpcomingJobs = asyncHandler(async (req, res) => {
  const { days } = req.validatedUpcoming;
  const now = new Date();
  const windowEnd = new Date(now.getTime() + days * MS_PER_DAY);

  const jobs = await JobApplication.find({
    user: req.user._id,
    $or: [
      { 'interviews.0': { $exists: true } },
      { 'assessments.0': { $exists: true } },
      { followUpDate: { $ne: null } },
    ],
  })
    .select('status company position interviews assessments followUpDate')
    .lean();

  const interviews = [];
  const assessments = [];
  const followUps = [];
  const overdueInterviews = [];
  const overdueAssessments = [];
  const overdueFollowUps = [];

  for (const job of jobs) {
    const jobId = String(job._id);
    const isTerminalStatus = EXCLUDED_ACTION_STATUSES.has(job.status);

    for (const interview of job.interviews || []) {
      if (interview.status !== 'scheduled') continue;
      const scheduledAt = new Date(interview.scheduledAt);
      const item = {
        id: String(interview._id),
        jobId,
        company: job.company,
        position: job.position,
        scheduledAt: interview.scheduledAt,
        type: interview.type,
        status: interview.status,
        link: interview.link,
        notes: interview.notes,
      };
      if (scheduledAt < now) {
        overdueInterviews.push(item);
      } else if (scheduledAt <= windowEnd) {
        interviews.push(item);
      }
    }

    if (isTerminalStatus) continue;

    for (const assessment of job.assessments || []) {
      if (assessment.status !== 'pending') continue;
      const dueDate = new Date(assessment.dueDate);
      const item = {
        id: String(assessment._id),
        jobId,
        company: job.company,
        position: job.position,
        title: assessment.title,
        dueDate: assessment.dueDate,
        platform: assessment.platform,
        status: assessment.status,
        link: assessment.link,
        notes: assessment.notes,
      };
      if (dueDate < now) {
        overdueAssessments.push(item);
      } else if (dueDate <= windowEnd) {
        assessments.push(item);
      }
    }

    if (job.followUpDate) {
      const followUpDate = new Date(job.followUpDate);
      const item = {
        jobId,
        company: job.company,
        position: job.position,
        followUpDate: job.followUpDate,
      };
      if (followUpDate < now) {
        overdueFollowUps.push(item);
      } else if (followUpDate <= windowEnd) {
        followUps.push(item);
      }
    }
  }

  interviews.sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
  assessments.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  followUps.sort((a, b) => new Date(a.followUpDate) - new Date(b.followUpDate));
  overdueInterviews.sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
  overdueAssessments.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  overdueFollowUps.sort((a, b) => new Date(a.followUpDate) - new Date(b.followUpDate));

  res.status(200).json({
    success: true,
    data: {
      days,
      interviews,
      assessments,
      followUps,
      overdue: {
        interviews: overdueInterviews,
        assessments: overdueAssessments,
        followUps: overdueFollowUps,
      },
    },
  });
});

export const getJobStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + STATS_WINDOW_DAYS * MS_PER_DAY);

  const [statusCounts, recentDocs, scheduledDocs] = await Promise.all([
    JobApplication.aggregate([
      { $match: { user: req.user._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    JobApplication.find({ user: req.user._id })
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .select('company position status appliedDate')
      .lean(),
    JobApplication.find({
      user: req.user._id,
      $or: [
        { 'interviews.0': { $exists: true } },
        { 'assessments.0': { $exists: true } },
        { followUpDate: { $ne: null } },
      ],
    })
      .select('status interviews assessments followUpDate')
      .lean(),
  ]);

  const byStatus = {};
  for (const status of APPLICATION_STATUSES) {
    byStatus[status] = 0;
  }

  let total = 0;
  for (const row of statusCounts) {
    if (row._id in byStatus) {
      byStatus[row._id] = row.count;
    }
    total += row.count;
  }

  let upcomingInterviews = 0;
  let pendingAssessments = 0;
  let followUpsDue = 0;

  for (const job of scheduledDocs) {
    const isTerminalStatus = EXCLUDED_ACTION_STATUSES.has(job.status);

    for (const interview of job.interviews || []) {
      if (interview.status !== 'scheduled') continue;
      const scheduledAt = new Date(interview.scheduledAt);
      if (scheduledAt >= now && scheduledAt <= windowEnd) {
        upcomingInterviews += 1;
      }
    }

    if (isTerminalStatus) continue;

    for (const assessment of job.assessments || []) {
      if (assessment.status === 'pending') {
        pendingAssessments += 1;
      }
    }

    if (job.followUpDate && new Date(job.followUpDate) <= windowEnd) {
      followUpsDue += 1;
    }
  }

  const recent = recentDocs.map((doc) => ({
    id: String(doc._id),
    company: doc.company,
    position: doc.position,
    status: doc.status,
    appliedDate: doc.appliedDate,
  }));

  res.status(200).json({
    success: true,
    data: {
      total,
      byStatus,
      upcomingInterviews,
      pendingAssessments,
      followUpsDue,
      recent,
    },
  });
});

export const getJobById = asyncHandler(async (req, res) => {
  const job = await JobApplication.findOne({ _id: req.params.id, user: req.user._id });
  if (!job) {
    throw new AppError('Job application not found', 404, 'NOT_FOUND');
  }

  res.status(200).json({
    success: true,
    data: job,
  });
});

export const updateJob = asyncHandler(async (req, res) => {
  const job = await JobApplication.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: req.validatedBody },
    { returnDocument: 'after', runValidators: true }
  );

  if (!job) {
    throw new AppError('Job application not found', 404, 'NOT_FOUND');
  }

  res.status(200).json({
    success: true,
    data: job,
  });
});

export const deleteJob = asyncHandler(async (req, res) => {
  const deleted = await JobApplication.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!deleted) {
    throw new AppError('Job application not found', 404, 'NOT_FOUND');
  }

  res.status(200).json({
    success: true,
    data: { id: String(deleted._id) },
  });
});
