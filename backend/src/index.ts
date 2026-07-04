import express, { NextFunction, Request, Response } from 'express';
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
import emotionsRoutes from './routes/emotions';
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
app.use('/api/emotions', emotionsRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok', model: process.env.VERTEX_AI_MODEL }));

// Catch-all error handler — must be registered after all routes. Without this, an error thrown
// inside any asyncHandler-wrapped route becomes a per-request 500 instead of an unhandled
// rejection that crashes the whole process (confirmed live: one bad query used to kill the server).
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API] Unhandled route error:', err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

async function bootstrap() {
  // Auto-create tables that don't ship with the rest of the BigQuery dataset yet
  // (safe for fresh installs — mirrors db/schema.bigquery.sql, run it directly for the full schema)
  await query(`
    CREATE TABLE IF NOT EXISTS person_maps (
      id              STRING DEFAULT GENERATE_UUID(),
      person_id       STRING NOT NULL,
      session_count   INTEGER DEFAULT 1,
      places_visited  JSON,
      emotion_history JSON,
      destinations    ARRAY<STRING>,
      interests       ARRAY<STRING>,
      likes           ARRAY<STRING>,
      dislikes        ARRAY<STRING>,
      connection_type_history JSON,
      budget_pattern  STRING,
      group_type      STRING,
      avg_group_size  INTEGER,
      last_session_id STRING,
      last_trip_id    STRING,
      created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP(),
      updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
    )
    CLUSTER BY person_id
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS incidents (
      id            STRING DEFAULT GENERATE_UUID(),
      place_id      STRING,
      lat           NUMERIC NOT NULL,
      lng           NUMERIC NOT NULL,
      type          STRING NOT NULL,
      description   STRING,
      severity      STRING DEFAULT 'medium',
      status        STRING DEFAULT 'open',
      reported_by   STRING DEFAULT 'citizen',
      officer_note  STRING,
      state         STRING,
      place_name    STRING,
      reported_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP(),
      resolved_at   TIMESTAMP
    )
    CLUSTER BY status, state
  `);

  app.listen(PORT, () => {
    console.log(`Bharat Sarthi backend running on port ${PORT}`);
  });
}

bootstrap().catch(console.error);
