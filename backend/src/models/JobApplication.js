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
    notes: {
      type: String,
      trim: true,
      maxlength: [5000, 'Notes must not exceed 5000 characters'],
      default: '',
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

const JobApplication = mongoose.model('JobApplication', jobApplicationSchema);

export default JobApplication;
