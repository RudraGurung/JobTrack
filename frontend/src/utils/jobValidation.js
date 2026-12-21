import {
  APPLICATION_STATUSES,
  ASSESSMENT_STATUSES,
  INTERVIEW_STATUSES,
  INTERVIEW_TYPES,
  JOB_TYPES,
  dateInputToIsoUtc,
  getTodayLocalDateString,
  isSafeHttpUrl,
  localDateTimeInputToIsoUtc,
  toDateInputValue,
  toLocalDateTimeInputValue,
} from './jobs.js';

export const JOB_FIELD_LIMITS = {
  company: 120,
  position: 120,
  location: 120,
  source: 120,
  notes: 5000,
  interviewLink: 2000,
  interviewNotes: 1000,
  assessmentTitle: 120,
  assessmentPlatform: 80,
  assessmentLink: 2000,
  assessmentNotes: 1000,
  maxSubdocItems: 20,
};

export function createEmptyInterview() {
  return {
    scheduledAt: '',
    type: 'other',
    status: 'scheduled',
    link: '',
    notes: '',
  };
}

export function createEmptyAssessment() {
  return {
    title: '',
    dueDate: '',
    platform: '',
    status: 'pending',
    link: '',
    notes: '',
  };
}

export function createInitialJobFormValues(job = null) {
  if (!job) {
    return {
      company: '',
      position: '',
      status: 'applied',
      jobType: 'full-time',
      location: '',
      source: '',
      appliedDate: getTodayLocalDateString(),
      followUpDate: '',
      notes: '',
      interviews: [],
      assessments: [],
    };
  }

  return {
    company: job.company || '',
    position: job.position || '',
    status: APPLICATION_STATUSES.includes(job.status) ? job.status : 'applied',
    jobType: JOB_TYPES.includes(job.jobType) ? job.jobType : 'full-time',
    location: job.location || '',
    source: job.source || '',
    appliedDate: toDateInputValue(job.appliedDate),
    followUpDate: toDateInputValue(job.followUpDate),
    notes: job.notes || '',
    interviews: Array.isArray(job.interviews)
      ? job.interviews.map((item) => ({
          scheduledAt: toLocalDateTimeInputValue(item.scheduledAt),
          type: INTERVIEW_TYPES.includes(item.type) ? item.type : 'other',
          status: INTERVIEW_STATUSES.includes(item.status) ? item.status : 'scheduled',
          link: item.link || '',
          notes: item.notes || '',
        }))
      : [],
    assessments: Array.isArray(job.assessments)
      ? job.assessments.map((item) => ({
          title: item.title || '',
          dueDate: toLocalDateTimeInputValue(item.dueDate),
          platform: item.platform || '',
          status: ASSESSMENT_STATUSES.includes(item.status) ? item.status : 'pending',
          link: item.link || '',
          notes: item.notes || '',
        }))
      : [],
  };
}

export function validateJobForm(values) {
  const errors = {};

  const company = (values.company || '').trim();
  if (!company) {
    errors.company = 'Company is required';
  } else if (company.length > JOB_FIELD_LIMITS.company) {
    errors.company = `Company must not exceed ${JOB_FIELD_LIMITS.company} characters`;
  }

  const position = (values.position || '').trim();
  if (!position) {
    errors.position = 'Position is required';
  } else if (position.length > JOB_FIELD_LIMITS.position) {
    errors.position = `Position must not exceed ${JOB_FIELD_LIMITS.position} characters`;
  }

  if (!APPLICATION_STATUSES.includes(values.status)) {
    errors.status = 'Please select a valid status';
  }

  if (!JOB_TYPES.includes(values.jobType)) {
    errors.jobType = 'Please select a valid job type';
  }

  if ((values.location || '').trim().length > JOB_FIELD_LIMITS.location) {
    errors.location = `Location must not exceed ${JOB_FIELD_LIMITS.location} characters`;
  }

  if ((values.source || '').trim().length > JOB_FIELD_LIMITS.source) {
    errors.source = `Source must not exceed ${JOB_FIELD_LIMITS.source} characters`;
  }

  if ((values.notes || '').trim().length > JOB_FIELD_LIMITS.notes) {
    errors.notes = `Notes must not exceed ${JOB_FIELD_LIMITS.notes} characters`;
  }

  if (values.appliedDate) {
    const appliedIso = dateInputToIsoUtc(values.appliedDate);
    if (!appliedIso) {
      errors.appliedDate = 'Applied date must be a valid date';
    } else if (values.appliedDate.trim() > getTodayLocalDateString()) {
      errors.appliedDate = 'Applied date cannot be in the future';
    }
  }

  if (values.followUpDate) {
    const followUpIso = dateInputToIsoUtc(values.followUpDate);
    if (!followUpIso) {
      errors.followUpDate = 'Follow-up date must be a valid date';
    }
  }

  const interviews = Array.isArray(values.interviews) ? values.interviews : [];
  if (interviews.length > JOB_FIELD_LIMITS.maxSubdocItems) {
    errors.interviews = `A job application can have at most ${JOB_FIELD_LIMITS.maxSubdocItems} interviews`;
  } else {
    interviews.forEach((item, index) => {
      const prefix = `interviews[${index}]`;
      if (!item.scheduledAt || !localDateTimeInputToIsoUtc(item.scheduledAt)) {
        errors[`${prefix}.scheduledAt`] = 'Interview date and time is required';
      }
      if (!INTERVIEW_TYPES.includes(item.type)) {
        errors[`${prefix}.type`] = 'Please select a valid interview type';
      }
      if (!INTERVIEW_STATUSES.includes(item.status)) {
        errors[`${prefix}.status`] = 'Please select a valid interview status';
      }
      const link = (item.link || '').trim();
      if (link) {
        if (link.length > JOB_FIELD_LIMITS.interviewLink) {
          errors[`${prefix}.link`] =
            `Link must not exceed ${JOB_FIELD_LIMITS.interviewLink} characters`;
        } else if (!isSafeHttpUrl(link)) {
          errors[`${prefix}.link`] = 'Link must be a valid http:// or https:// URL';
        }
      }
      if ((item.notes || '').trim().length > JOB_FIELD_LIMITS.interviewNotes) {
        errors[`${prefix}.notes`] =
          `Notes must not exceed ${JOB_FIELD_LIMITS.interviewNotes} characters`;
      }
    });
  }

  const assessments = Array.isArray(values.assessments) ? values.assessments : [];
  if (assessments.length > JOB_FIELD_LIMITS.maxSubdocItems) {
    errors.assessments = `A job application can have at most ${JOB_FIELD_LIMITS.maxSubdocItems} assessments`;
  } else {
    assessments.forEach((item, index) => {
      const prefix = `assessments[${index}]`;
      const title = (item.title || '').trim();
      if (!title) {
        errors[`${prefix}.title`] = 'Assessment title is required';
      } else if (title.length > JOB_FIELD_LIMITS.assessmentTitle) {
        errors[`${prefix}.title`] =
          `Title must not exceed ${JOB_FIELD_LIMITS.assessmentTitle} characters`;
      }
      if (!item.dueDate || !localDateTimeInputToIsoUtc(item.dueDate)) {
        errors[`${prefix}.dueDate`] = 'Due date and time is required';
      }
      if ((item.platform || '').trim().length > JOB_FIELD_LIMITS.assessmentPlatform) {
        errors[`${prefix}.platform`] =
          `Platform must not exceed ${JOB_FIELD_LIMITS.assessmentPlatform} characters`;
      }
      if (!ASSESSMENT_STATUSES.includes(item.status)) {
        errors[`${prefix}.status`] = 'Please select a valid assessment status';
      }
      const link = (item.link || '').trim();
      if (link) {
        if (link.length > JOB_FIELD_LIMITS.assessmentLink) {
          errors[`${prefix}.link`] =
            `Link must not exceed ${JOB_FIELD_LIMITS.assessmentLink} characters`;
        } else if (!isSafeHttpUrl(link)) {
          errors[`${prefix}.link`] = 'Link must be a valid http:// or https:// URL';
        }
      }
      if ((item.notes || '').trim().length > JOB_FIELD_LIMITS.assessmentNotes) {
        errors[`${prefix}.notes`] =
          `Notes must not exceed ${JOB_FIELD_LIMITS.assessmentNotes} characters`;
      }
    });
  }

  return errors;
}

export function buildJobPayload(values, initialJob = null) {
  const payload = {
    company: (values.company || '').trim(),
    position: (values.position || '').trim(),
    status: values.status,
    jobType: values.jobType,
    location: (values.location || '').trim(),
    source: (values.source || '').trim(),
    notes: (values.notes || '').trim(),
    interviews: (values.interviews || []).map((item) => ({
      scheduledAt: localDateTimeInputToIsoUtc(item.scheduledAt),
      type: item.type,
      status: item.status,
      link: (item.link || '').trim(),
      notes: (item.notes || '').trim(),
    })),
    assessments: (values.assessments || []).map((item) => ({
      title: (item.title || '').trim(),
      dueDate: localDateTimeInputToIsoUtc(item.dueDate),
      platform: (item.platform || '').trim(),
      status: item.status,
      link: (item.link || '').trim(),
      notes: (item.notes || '').trim(),
    })),
  };

  if (values.appliedDate) {
    if (
      initialJob?.appliedDate &&
      values.appliedDate === toDateInputValue(initialJob.appliedDate)
    ) {
      payload.appliedDate = initialJob.appliedDate;
    } else {
      const iso = dateInputToIsoUtc(values.appliedDate);
      if (iso) payload.appliedDate = iso;
    }
  }

  if (!values.followUpDate) {
    payload.followUpDate = null;
  } else if (
    initialJob?.followUpDate &&
    values.followUpDate === toDateInputValue(initialJob.followUpDate)
  ) {
    payload.followUpDate = initialJob.followUpDate;
  } else {
    payload.followUpDate = dateInputToIsoUtc(values.followUpDate);
  }

  return payload;
}
