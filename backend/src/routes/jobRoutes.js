import { Router } from 'express';
import {
  createJob,
  deleteJob,
  getJobById,
  getJobStats,
  listJobs,
  updateJob,
} from '../controllers/jobController.js';
import { protect } from '../middleware/auth.js';
import {
  validateCreateJob,
  validateListJobsQuery,
  validateObjectIdParam,
  validateUpdateJob,
} from '../middleware/validateJob.js';

const router = Router();

router.use(protect);

// Register /stats before /:id so "stats" is never treated as an ObjectId param
router.get('/stats', getJobStats);
router.get('/', validateListJobsQuery, listJobs);
router.post('/', validateCreateJob, createJob);
router.get('/:id', validateObjectIdParam, getJobById);
router.patch('/:id', validateObjectIdParam, validateUpdateJob, updateJob);
router.delete('/:id', validateObjectIdParam, deleteJob);

export default router;
