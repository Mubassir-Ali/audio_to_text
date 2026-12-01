import { Request, Response } from 'express';
import { transcriptionQueue } from '../queues/transcription.queue.js';

export class JobController {
  static async checkStatus(req: Request, res: Response) {
    // Ensure jobId is treated as a string
    const jobId = Array.isArray(req.params.jobId) 
      ? req.params.jobId[0] 
      : req.params.jobId;

    if (!jobId) {
      return res.status(400).json({ error: 'Job ID is required' });
    }

    const job = await transcriptionQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const state = await job.getState();
    const progress = job.progress;

    if (state === 'completed') {
      return res.status(200).json({ state, progress, result: job.returnvalue });
    } else if (state === 'failed') {
      return res.status(500).json({ state, failedReason: job.failedReason });
    } else {
      return res.status(200).json({ state, progress });
    }
  }
}