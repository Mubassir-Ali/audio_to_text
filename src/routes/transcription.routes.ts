import { Router } from 'express';
import { upload } from '../middlewares/upload.middleware.js';
import { TranscriptionController } from '../controllers/transcription.controller.js';
import { JobController } from '../controllers/Job.controller.js';

const router = Router();

router.post('/', upload.single('audio'), TranscriptionController.handleTranscription);
router.get('/:jobId', JobController.checkStatus);

export const transcriptionRoutes = router;