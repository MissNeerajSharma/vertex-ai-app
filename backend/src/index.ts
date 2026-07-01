import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import chatRoutes from './routes/chat';
import itineraryRoutes from './routes/itinerary';
import placesRoutes from './routes/places';
import officersRoutes from './routes/officers';
import analyticsRoutes from './routes/analytics';
import feedbackRoutes from './routes/feedback';
import briefRoutes from './routes/brief';
import incidentsRoutes from './routes/incidents';
import personRoutes from './routes/person';
import { query } from './db/client';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.use('/api/chat', chatRoutes);
app.use('/api/person', personRoutes);
app.use('/api/itinerary', itineraryRoutes);
app.use('/api/places', placesRoutes);
app.use('/api/officers', officersRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/brief', briefRoutes);
app.use('/api/incidents', incidentsRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok', model: process.env.OLLAMA_MODEL }));

async function bootstrap() {
  // Auto-create person_maps table if missing
  await query(`
    CREATE TABLE IF NOT EXISTS person_maps (
      id              STRING,
      person_id       STRING,
      session_count   INT64,
      places_visited  JSONB DEFAULT '[]',
      emotion_history JSONB DEFAULT '{}',
      destinations    TEXT[] DEFAULT '{}',
      interests       TEXT[] DEFAULT '{}',
      budget_pattern  TEXT,
      group_type      TEXT,
      avg_group_size  INTEGER,
      last_session_id TEXT,
      last_trip_id    TEXT,
      created_at      TIMESTAMPTZ DEFAULT NOW(),
      updated_at      TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  app.listen(PORT, () => {
    console.log(`Bharat Sarthi backend running on port ${PORT}`);
  });
}

bootstrap().catch(console.error);
