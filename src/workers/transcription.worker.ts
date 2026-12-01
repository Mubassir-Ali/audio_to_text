import { Worker } from 'bullmq';
import { redisConnection } from '../config/redis.js';
import { FFmpegService } from '../services/ffmpeg.service.js';
import { GeminiService } from '../services/gemini.service.js';
import fs from 'fs';

interface TranscriptSegment {
    start: string;
    end: string;
    text: string;
}

const worker = new Worker('transcription-queue', async (job) => {
    const { filePath, includeTimestamps } = job.data;
    let normalizedPath: string | undefined;
    let chunkPaths: string[] = [];

    try {
        // Step 1: Normalization
        await job.updateProgress(10);
        normalizedPath = await FFmpegService.normalizeAudio(filePath);

        // Step 2: Splitting into chunks
        await job.updateProgress(25);
        chunkPaths = await FFmpegService.splitAudioIntoChunks(normalizedPath, 300);

        const totalChunks = chunkPaths.length;
        await job.updateProgress(30); // Chunking complete, ready to transcribe

        let result;

        if (!includeTimestamps) {
            let fullTranscript = '';
            for (let i = 0; i < totalChunks; i++) {
                const text = await GeminiService.transcribeAudio(chunkPaths[i]);
                fullTranscript += (fullTranscript ? ' ' : '') + text.trim();
                
                // Dynamic progress calculation: spans from 30% to 90% based on chunks processed
                const progressPercent = 30 + Math.floor(((i + 1) / totalChunks) * 60);
                await job.updateProgress(progressPercent);
            }
            result = { transcript: fullTranscript };
        } else {
            let allSegments: TranscriptSegment[] = [];
            let cumulativeSeconds = 0;

            for (let i = 0; i < totalChunks; i++) {
                const segments = await GeminiService.transcribeWithTimestamps(chunkPaths[i]);
                const adjusted = segments.map((seg: any) => {
                    const startSec = timeToSec(seg.start) + cumulativeSeconds;
                    const endSec = timeToSec(seg.end) + cumulativeSeconds;
                    return { start: secToTime(startSec), end: secToTime(endSec), text: seg.text };
                });

                allSegments = allSegments.concat(adjusted);
                if (segments.length > 0) {
                    cumulativeSeconds += timeToSec(segments[segments.length - 1].end);
                } else {
                    cumulativeSeconds += 300;
                }

                // Dynamic progress calculation: spans from 30% to 90% based on chunks processed
                const progressPercent = 30 + Math.floor(((i + 1) / totalChunks) * 60);
                await job.updateProgress(progressPercent);
            }
            result = { segments: allSegments };
        }

        // Step 3: Finalized
        await job.updateProgress(100);
        return result;

    } finally {
        if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
        if (normalizedPath && fs.existsSync(normalizedPath)) fs.unlinkSync(normalizedPath);
        for (const chunk of chunkPaths) {
            if (fs.existsSync(chunk)) fs.unlinkSync(chunk);
        }
    }
}, { connection: redisConnection });

worker.on('completed', (job) => {
    console.log(`Job ${job.id} completed successfully.`);
});

worker.on('failed', (job, err) => {
    console.error(`Job ${job?.id} failed: ${err.message}`);
});

// Helper functions
function timeToSec(timeStr: string): number {
    const parts = timeStr.split(':').map(Number);
    return parts.length === 2 ? parts[0] * 60 + parts[1] : 0;
}

function secToTime(totalSec: number): string {
    const m = Math.floor(totalSec / 60);
    const s = Math.floor(totalSec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}