import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import path from 'path';
import fs from 'fs';

if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic as unknown as string);
}

export class FFmpegService {
  static async normalizeAudio(inputPath: string): Promise<string> {
    const outputDir = path.resolve('processed');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const outputPath = path.join(outputDir, `${path.parse(inputPath).name}_normalized.wav`);

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .outputOptions([
          '-ar 16000',
          '-ac 1',
          '-b:a 64k'
        ])
        .save(outputPath)
        .on('end', () => resolve(outputPath))
        .on('error', (err) => reject(new Error(`FFmpeg conversion failed: ${err.message}`)));
    });
  }

  /**
   * Splits an audio file into sequential chunks (default: 5 minutes / 300 seconds each).
   */
  static async splitAudioIntoChunks(inputPath: string, segmentSeconds: number = 300): Promise<string[]> {
    const chunkDir = path.resolve('processed_chunks');
    if (!fs.existsSync(chunkDir)) {
      fs.mkdirSync(chunkDir, { recursive: true });
    }

    const outputPattern = path.join(chunkDir, 'chunk_%03d.wav');

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .outputOptions([
          '-ar 16000',
          '-ac 1',
          '-f segment',
          `-segment_time ${segmentSeconds}`,
          '-reset_timestamps 1'
        ])
        .output(outputPattern)
        .on('end', () => {
          // Gather all generated chunk file paths sorted alphabetically
          const chunkFiles = fs.readdirSync(chunkDir)
            .filter(file => file.startsWith('chunk_') && file.endsWith('.wav'))
            .map(file => path.join(chunkDir, file))
            .sort();
          resolve(chunkFiles);
        })
        .on('error', (err) => reject(new Error(`FFmpeg chunking failed: ${err.message}`)))
        .run();
    });
  }
}