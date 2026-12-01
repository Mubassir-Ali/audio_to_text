import IORedis from 'ioredis';

const RedisClient = (IORedis as any).default || IORedis;

// Shared Redis connection singleton configured specifically for BullMQ
export const redisConnection = new RedisClient({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null, // Mandatory requirement for BullMQ
});

redisConnection.on('connect', () => {
  console.log('Connected to Redis successfully.');
});

redisConnection.on('error', (err: Error) => {
  console.error('Redis connection error:', err);
});