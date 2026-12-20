import mongoose from 'mongoose';

export const APPLICATION_STATUSES = [
  'saved',
  'applied',
  'assessment',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
];

export const JOB_TYPES = [
  'full-time',
  'part-time',
  'internship',
  'contract',
  'freelance',
  'remote',
];

export const INTERVIEW_TYPES = ['phone', 'technical', 'hr', 'onsite', 'final', 'other'];

export const INTERVIEW_STATUSES = ['scheduled', 'completed', 'cancelled'];

export const ASSESSMENT_STATUSES = ['pending', 'submitted', 'passed', 'failed'];

export function isValidOptionalHttpUrl(value) {
  if (!value) return true;
  if (typeof value !== 'string' || value.length > 2000) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const interviewSchema = new mongoose.Schema(
  {
    scheduledAt: {
      type: Date,
      required: [true, 'Interview scheduledAt is required'],
    },
    type: {
      type: String,
      enum: {
        values: INTERVIEW_TYPES,
        message: `Interview type must be one of: ${INTERVIEW_TYPES.join(', ')}`,
      },
      default: 'other',
    },
    status: {
      type: String,
      enum: {
        values: INTERVIEW_STATUSES,
        message: `Interview status must be one of: ${INTERVIEW_STATUSES.join(', ')}`,
      },
      default: 'scheduled',
    },
    link: {
      type: String,
      trim: true,
      maxlength: [2000, 'Interview link must not exceed 2000 characters'],
      default: '',
      validate: {
        validator: isValidOptionalHttpUrl,
        message: 'Interview link must be a valid http:// or https:// URL',
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Interview notes must not exceed 1000 characters'],
      default: '',
    },
  },
  { _id: true }
);

const assessmentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Assessment title is required'],
      trim: true,
      maxlength: [120, 'Assessment title must not exceed 120 characters'],
    },
    dueDate: {
      type: Date,
      required: [true, 'Assessment dueDate is required'],
    },
    platform: {
      type: String,
      trim: true,
      maxlength: [80, 'Assessment platform must not exceed 80 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ASSESSMENT_STATUSES,
        message: `Assessment status must be one of: ${ASSESSMENT_STATUSES.join(', ')}`,
      },
      default: 'pending',
    },
    link: {
      type: String,
      trim: true,
      maxlength: [2000, 'Assessment link must not exceed 2000 characters'],
      default: '',
      validate: {
        validator: isValidOptionalHttpUrl,
        message: 'Assessment link must be a valid http:// or https:// URL',
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Assessment notes must not exceed 1000 characters'],
      default: '',
    },
  },
  { _id: true }
);

const jobApplicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [120, 'Company name must not exceed 120 characters'],
    },
    position: {
      type: String,
      required: [true, 'Position title is required'],
      trim: true,
      maxlength: [120, 'Position title must not exceed 120 characters'],
    },
    status: {
      type: String,
      enum: {
        values: APPLICATION_STATUSES,
        message: `Status must be one of: ${APPLICATION_STATUSES.join(', ')}`,
      },
      default: 'applied',
      index: true,
    },
    location: {
      type: String,
      trim: true,
      maxlength: [120, 'Location must not exceed 120 characters'],
      default: '',
    },
    jobType: {
      type: String,
      enum: {
        values: JOB_TYPES,
        message: `Job type must be one of: ${JOB_TYPES.join(', ')}`,
      },
      default: 'full-time',
    },
    source: {
      type: String,
      trim: true,
      maxlength: [120, 'Source must not exceed 120 characters'],
      default: '',
    },
    appliedDate: {
      type: Date,
      default: Date.now,
    },
    followUpDate: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [5000, 'Notes must not exceed 5000 characters'],
      default: '',
    },
    interviews: {
      type: [interviewSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 20,
        message: 'A job application can have at most 20 interviews',
      },
    },
    assessments: {
      type: [assessmentSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 20,
        message: 'A job application can have at most 20 assessments',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Mongoose 9: no legacy `background` index option
jobApplicationSchema.index({ user: 1, status: 1 });
jobApplicationSchema.index({ user: 1, appliedDate: -1 });
jobApplicationSchema.index({ user: 1, 'interviews.scheduledAt': 1 });
jobApplicationSchema.index({ user: 1, 'assessments.dueDate': 1 });
jobApplicationSchema.index({ user: 1, followUpDate: 1 });

const JobApplication = mongoose.model('JobApplication', jobApplicationSchema);

export default JobApplication;
