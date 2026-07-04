-- Bharat Sarthi PoC Schema — PostgreSQL (LEGACY)
--
-- Superseded by db/schema.bigquery.sql. The app now runs on BigQuery; this file
-- is kept only as the historical reference the BigQuery schema was converted from.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── PLACES ──────────────────────────────────────────────────────────────────
CREATE TABLE places (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          TEXT NOT NULL,
  state         TEXT NOT NULL,
  district      TEXT,
  lat           DECIMAL(10,7) NOT NULL,
  lng           DECIMAL(10,7) NOT NULL,
  category      TEXT NOT NULL,             -- temple, fort, nature, art, food, ritual
  description   TEXT,
  unique_fact   TEXT,
  emotions      TEXT[] DEFAULT '{}',        -- wonder, joy, calm, festive, reverence
  best_months   TEXT[] DEFAULT '{}',
  best_times    TEXT[] DEFAULT '{}',        -- 6-9am, 5-7pm etc
  group_types   TEXT[] DEFAULT '{}',        -- family, couple, solo, bus
  accessibility BOOLEAN DEFAULT false,
  eco_zone      BOOLEAN DEFAULT false,
  asi_protected BOOLEAN DEFAULT false,
  image_url     TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─── PLACE INTELLIGENCE (living profile) ─────────────────────────────────────
CREATE TABLE place_profiles (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  place_id        UUID REFERENCES places(id) ON DELETE CASCADE,
  crowd_now       INTEGER DEFAULT 0,        -- 0-100 scale
  crowd_forecast  JSONB DEFAULT '{}',       -- {hour: density} map
  emotion_scores  JSONB DEFAULT '{}',       -- {wonder: 0.87, joy: 0.65}
  avg_rating      DECIMAL(3,2) DEFAULT 0,
  total_visits    INTEGER DEFAULT 0,
  artisan_available BOOLEAN DEFAULT true,
  festival_active TEXT,
  festival_days   INTEGER DEFAULT 0,
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── OFFICERS ────────────────────────────────────────────────────────────────
CREATE TABLE officers (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL,
  state       TEXT NOT NULL,
  languages   TEXT[] DEFAULT '{}',
  specialties TEXT[] DEFAULT '{}',          -- temples, art, food, history
  rating      DECIMAL(3,2) DEFAULT 5.0,
  trips_done  INTEGER DEFAULT 0,
  phone       TEXT,
  available   BOOLEAN DEFAULT true,
  photo_url   TEXT,
  verified    BOOLEAN DEFAULT true,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── CITIZEN PROFILES ────────────────────────────────────────────────────────
CREATE TABLE citizen_profiles (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id      TEXT UNIQUE NOT NULL,
  group_type      TEXT,                     -- family, couple, solo, bus
  group_size      INTEGER,
  ages            INTEGER[] DEFAULT '{}',
  home_state      TEXT,
  languages       TEXT[] DEFAULT '{}',
  interests       TEXT[] DEFAULT '{}',
  emotions_wanted TEXT[] DEFAULT '{}',
  budget          TEXT,                     -- low, mid, high
  travel_days     INTEGER,
  accessibility   BOOLEAN DEFAULT false,
  destination     TEXT,
  raw_profile     JSONB DEFAULT '{}',       -- full LLM-extracted JSON
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── CHAT SESSIONS ───────────────────────────────────────────────────────────
CREATE TABLE chat_sessions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id  TEXT UNIQUE NOT NULL,
  messages    JSONB DEFAULT '[]',           -- [{role, content, ts}]
  phase       TEXT DEFAULT 'onboarding',   -- onboarding | profiled | itinerary
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── TRIPS ───────────────────────────────────────────────────────────────────
CREATE TABLE trips (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id      UUID REFERENCES citizen_profiles(id),
  officer_id      UUID REFERENCES officers(id),
  state           TEXT NOT NULL,
  title           TEXT,
  narrative       TEXT,                     -- LLM-generated itinerary text
  emotion_map     TEXT[] DEFAULT '{}',
  eco_compliant   BOOLEAN DEFAULT false,
  status          TEXT DEFAULT 'planned',   -- planned, active, completed
  start_date      DATE,
  end_date        DATE,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── TRIP STOPS ──────────────────────────────────────────────────────────────
CREATE TABLE trip_stops (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  trip_id     UUID REFERENCES trips(id) ON DELETE CASCADE,
  place_id    UUID REFERENCES places(id),
  day         INTEGER NOT NULL,
  time_slot   TEXT,
  duration_h  DECIMAL(4,2),
  note        TEXT,
  order_idx   INTEGER NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── FEEDBACK ────────────────────────────────────────────────────────────────
CREATE TABLE feedback (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  trip_id         UUID REFERENCES trips(id),
  officer_id      UUID REFERENCES officers(id),
  overall_rating  INTEGER CHECK (overall_rating BETWEEN 1 AND 5),
  officer_rating  INTEGER CHECK (officer_rating BETWEEN 1 AND 5),
  emotions_felt   TEXT[] DEFAULT '{}',
  raw_feedback    TEXT,
  sentiment_score DECIMAL(3,2),             -- -1 to 1
  eco_complied    BOOLEAN,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── AIRLINE INTAKE (international) ──────────────────────────────────────────
CREATE TABLE airline_intake (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nationality     TEXT NOT NULL,
  destination     TEXT NOT NULL,
  travel_window   TEXT,
  opted_in        BOOLEAN DEFAULT false,
  profile_id      UUID REFERENCES citizen_profiles(id),
  airline         TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── INCIDENTS (citizen-reported nuisance issues) ────────────────────────────
CREATE TABLE incidents (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  place_id      UUID REFERENCES places(id) ON DELETE SET NULL,
  lat           DECIMAL(10,7) NOT NULL,
  lng           DECIMAL(10,7) NOT NULL,
  type          TEXT NOT NULL,               -- overcrowding, litter, safety, noise, etc.
  description   TEXT,
  severity      TEXT DEFAULT 'medium' CHECK (severity IN ('low','medium','high')),
  status        TEXT DEFAULT 'open'   CHECK (status IN ('open','dispatched','resolved')),
  reported_by   TEXT DEFAULT 'citizen',
  officer_note  TEXT,
  state         TEXT,
  place_name    TEXT,
  reported_at   TIMESTAMPTZ DEFAULT NOW(),
  resolved_at   TIMESTAMPTZ
);

-- ─── INDEXES ─────────────────────────────────────────────────────────────────
CREATE INDEX idx_places_state ON places(state);
CREATE INDEX idx_places_emotions ON places USING GIN(emotions);
CREATE INDEX idx_places_group_types ON places USING GIN(group_types);
CREATE INDEX idx_trips_state ON trips(state);
CREATE INDEX idx_trips_status ON trips(status);
CREATE INDEX idx_feedback_trip ON feedback(trip_id);
CREATE INDEX idx_chat_session ON chat_sessions(session_id);
CREATE INDEX idx_profile_session ON citizen_profiles(session_id);
CREATE INDEX idx_incidents_status ON incidents(status);
CREATE INDEX idx_incidents_state  ON incidents(state);
CREATE INDEX idx_incidents_type   ON incidents(type);
