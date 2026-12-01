import { Queue } from 'bullmq';
import { redisConnection } from '../config/redis.js';

export const transcriptionQueue = new Queue('transcription-queue', { 
  connection: redisConnection 
});