import { Request, Response } from 'express';
import { transcriptionQueue } from '../queues/transcription.queue.js';

export class TranscriptionController {
  static async handleTranscription(req: Request, res: Response) {
    if (!req.file) {
      return res.status(400).json({ error: 'Audio file is required.' });
    }

    const includeTimestamps = req.query.timestamps === 'true';

    // Add job to BullMQ and return jobId immediately
    const job = await transcriptionQueue.add('transcribe-file', {
      filePath: req.file.path,
      includeTimestamps,
    });

    return res.status(202).json({
      success: true,
      message: 'Audio file accepted and queued for background processing.',
      jobId: job.id,
    });
  }
}