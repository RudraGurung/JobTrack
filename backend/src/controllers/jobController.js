import JobApplication, { APPLICATION_STATUSES } from '../models/JobApplication.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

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
  const { status, jobType, search, sort, page, limit } = req.validatedQuery;

  const filter = { user: req.user._id };

  if (status) {
    filter.status = status;
  }

  if (jobType) {
    filter.jobType = jobType;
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

export const getJobStats = asyncHandler(async (req, res) => {
  const results = await JobApplication.aggregate([
    { $match: { user: req.user._id } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const byStatus = {};
  for (const status of APPLICATION_STATUSES) {
    byStatus[status] = 0;
  }

  let total = 0;
  for (const row of results) {
    if (row._id in byStatus) {
      byStatus[row._id] = row.count;
    }
    total += row.count;
  }

  res.status(200).json({
    success: true,
    data: {
      total,
      byStatus,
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
