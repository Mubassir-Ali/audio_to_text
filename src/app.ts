import express from 'express';
import cors from 'cors';
import { transcriptionRoutes } from './routes/transcription.routes.js';

const app = express();

app.use(cors());
app.use(express.json());
app.use('/api/transcribe', transcriptionRoutes);

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'UP', service: 'Transcription Pipeline API' });
});

export default app;