import { GoogleGenAI, Type } from '@google/genai';
import * as fs from 'fs';
import { ENV } from '../config/env.js';

const ai = new GoogleGenAI({ apiKey: ENV.GEMINI_API_KEY });

export interface TranscriptSegment {
  start: string;
  end: string;
  text: string;
}

export class GeminiService {
  /**
   * Transcribes audio into plain text.
   */
  static async transcribeAudio(filePath: string, mimeType: string = 'audio/wav'): Promise<string> {
    const audioBytes = fs.readFileSync(filePath);
    const audioPart = {
      inlineData: {
        data: audioBytes.toString('base64'),
        mimeType,
      },
    };

    const response = await ai.models.generateContent({
      model: ENV.GEMINI_MODEL,
      contents: [
        audioPart,
        'Accurately transcribe the spoken content of this audio file into text. Return only the transcript.',
      ],
    });

    return response.text || '';
  }

  /**
   * Transcribes audio and returns structured chronological segments with timestamps.
   */
  static async transcribeWithTimestamps(filePath: string, mimeType: string = 'audio/wav'): Promise<TranscriptSegment[]> {
    const audioBytes = fs.readFileSync(filePath);
    const audioPart = {
      inlineData: {
        data: audioBytes.toString('base64'),
        mimeType,
      },
    };

    const response = await ai.models.generateContent({
      model: ENV.GEMINI_MODEL,
      contents: [
        audioPart,
        'Transcribe this audio file into chronological segments. Provide start time, end time, and the text for each segment.',
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              start: { type: Type.STRING, description: 'Start timestamp (e.g. 00:00)' },
              end: { type: Type.STRING, description: 'End timestamp (e.g. 00:05)' },
              text: { type: Type.STRING, description: 'Spoken dialogue text' },
            },
            required: ['start', 'end', 'text'],
          },
        },
      },
    });

    try {
      return JSON.parse(response.text || '[]') as TranscriptSegment[];
    } catch (error) {
      throw new Error('Failed to parse JSON timestamp response from model.');
    }
  }
}