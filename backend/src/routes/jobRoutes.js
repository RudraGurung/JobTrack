import { Router } from 'express';
import {
  createJob,
  deleteJob,
  getJobById,
  getJobStats,
  getUpcomingJobs,
  listJobs,
  updateJob,
} from '../controllers/jobController.js';
import { protect } from '../middleware/auth.js';
import {
  validateCreateJob,
  validateListJobsQuery,
  validateObjectIdParam,
  validateUpcomingQuery,
  validateUpdateJob,
} from '../middleware/validateJob.js';

const router = Router();

router.use(protect);

// Register /stats and /upcoming before /:id so they are never treated as ObjectId params
router.get('/stats', getJobStats);
router.get('/upcoming', validateUpcomingQuery, getUpcomingJobs);
router.get('/', validateListJobsQuery, listJobs);
router.post('/', validateCreateJob, createJob);
router.get('/:id', validateObjectIdParam, getJobById);
router.patch('/:id', validateObjectIdParam, validateUpdateJob, updateJob);
router.delete('/:id', validateObjectIdParam, deleteJob);

export default router;
