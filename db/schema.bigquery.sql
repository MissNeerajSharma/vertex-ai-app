-- Bharat Sarthi — BigQuery Schema
--
-- Converted from db/schema.sql (PostgreSQL) for the BigQuery + Vertex AI migration.
-- Dataset: hackothon-500509.bharat_sarthi
--
-- Conversion notes (Postgres -> BigQuery GoogleSQL):
--   UUID PRIMARY KEY DEFAULT uuid_generate_v4()  -> STRING DEFAULT GENERATE_UUID()
--     BigQuery has no UUID type and no enforced PRIMARY KEY/UNIQUE constraints —
--     uniqueness (e.g. person_maps.person_id, chat_sessions.session_id) must be
--     enforced in application code (check-then-insert / MERGE), not in DDL.
--   TEXT[] / type[]                              -> ARRAY<STRING> / ARRAY<type> (REPEATED mode)
--   JSONB                                        -> JSON
--   TIMESTAMPTZ DEFAULT NOW()                    -> TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
--   DECIMAL(p,s)                                 -> NUMERIC
--   REFERENCES ... ON DELETE CASCADE/SET NULL    -> dropped (BigQuery FKs are informational-only,
--     not enforced, and don't cascade) — cascade behavior must be handled in application code.
--   CHECK (col IN (...))                         -> dropped (not supported); validate in app code.
--   btree/GIN indexes                            -> replaced with CLUSTER BY on the columns each
--     table is actually filtered/joined on most often.
--
-- Run with: bq query --use_legacy_sql=false < db/schema.bigquery.sql
-- (or the backend's bootstrap() step, which runs the CREATE TABLE IF NOT EXISTS statements
--  for tables that must exist before the app can serve traffic)
--
-- The tables below marked [existing] already exist in the live dataset as of 2026-07-04 —
-- included here so this file is a complete, accurate mirror of the real schema, not just
-- the two new tables. Statements are idempotent (IF NOT EXISTS) so re-running is safe.

-- ─── PLACES [existing] ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.places` (
  id            STRING DEFAULT GENERATE_UUID(),
  name          STRING NOT NULL,
  state         STRING NOT NULL,
  district      STRING,
  lat           NUMERIC NOT NULL,
  lng           NUMERIC NOT NULL,
  category      STRING NOT NULL,
  description   STRING,
  unique_fact   STRING,
  emotions      ARRAY<STRING>,
  best_months   ARRAY<STRING>,
  best_times    ARRAY<STRING>,
  group_types   ARRAY<STRING>,
  accessibility BOOL DEFAULT false,
  eco_zone      BOOL DEFAULT false,
  asi_protected BOOL DEFAULT false,
  image_url     STRING,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
CLUSTER BY state, category;

-- ─── PLACE INTELLIGENCE (living profile) [existing] ──────────────────────────
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.place_profiles` (
  id                 STRING DEFAULT GENERATE_UUID(),
  place_id           STRING,
  crowd_now          INTEGER DEFAULT 0,
  crowd_forecast     JSON,
  emotion_scores     JSON,
  avg_rating         NUMERIC DEFAULT 0,
  total_visits       INTEGER DEFAULT 0,
  artisan_available  BOOL DEFAULT true,
  festival_active    STRING,
  festival_days      INTEGER DEFAULT 0,
  updated_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
CLUSTER BY place_id;

-- ─── OFFICERS [existing] ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.officers` (
  id          STRING DEFAULT GENERATE_UUID(),
  name        STRING NOT NULL,
  state       STRING NOT NULL,
  languages   ARRAY<STRING>,
  specialties ARRAY<STRING>,
  rating      NUMERIC DEFAULT 5.0,
  trips_done  INTEGER DEFAULT 0,
  phone       STRING,
  available   BOOL DEFAULT true,
  photo_url   STRING,
  verified    BOOL DEFAULT true,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
CLUSTER BY state;

-- ─── CITIZEN PROFILES [existing] ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.citizen_profiles` (
  id              STRING DEFAULT GENERATE_UUID(),
  session_id      STRING NOT NULL,
  group_type      STRING,
  group_size      INTEGER,
  ages            ARRAY<INTEGER>,
  home_state      STRING,
  languages       ARRAY<STRING>,
  interests       ARRAY<STRING>,
  emotions_wanted ARRAY<STRING>,
  likes           ARRAY<STRING>,   -- opportunistically captured, e.g. "spicy food", "sunrise views"
  dislikes        ARRAY<STRING>,   -- e.g. "crowds", "long car rides"
  connection_type ARRAY<STRING>,   -- spiritual|adventure|romantic|family-bonding|educational|solitude|festive|aesthetic
  budget          STRING,
  travel_days     INTEGER,
  accessibility   BOOL DEFAULT false,
  destination     STRING,
  raw_profile     JSON,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP(),
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
CLUSTER BY session_id;

-- ─── CHAT SESSIONS [existing] ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.chat_sessions` (
  id              STRING DEFAULT GENERATE_UUID(),
  session_id      STRING NOT NULL,
  messages        JSON,
  phase           STRING DEFAULT 'onboarding',
  initial_emotion STRING,   -- wonder|joy|calm|festive — the Home page feeling card, anchors the system prompt
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP(),
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
CLUSTER BY session_id;

-- ─── EMOTION CATALOG (view, not a table) — auto-computed, always in sync with places/place_profiles ──
-- Ranks places per feeling (wonder|joy|calm|festive) by emotion_scores/tag match. See the CREATE VIEW
-- statement applied live via the Node BigQuery client (not reproduced here since it embeds a large
-- CASE-based image_url lookup — image_url is baked into the view rather than UPDATEd onto `places`
-- because DML is blocked in sandbox mode; migrate to places.image_url once billing is enabled).
-- Columns: emotion, place_id, place_name, state, category, description, unique_fact, image_url,
--          avg_rating, total_visits, crowd_now, emotion_fit, rank_in_emotion

-- ─── EMOTION NOTES (optional LLM-written cultural blurbs, cached) ────────────────────────────────────
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.emotion_notes` (
  id           STRING DEFAULT GENERATE_UUID(),
  emotion      STRING NOT NULL,
  place_id     STRING NOT NULL,
  note         STRING,
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
CLUSTER BY emotion, place_id;

-- ─── TRIPS [existing] ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.trips` (
  id            STRING DEFAULT GENERATE_UUID(),
  profile_id    STRING,
  officer_id    STRING,
  state         STRING NOT NULL,
  title         STRING,
  narrative     STRING,
  emotion_map   ARRAY<STRING>,
  eco_compliant BOOL DEFAULT false,
  status        STRING DEFAULT 'planned',
  start_date    DATE,
  end_date      DATE,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
CLUSTER BY state, status;

-- ─── TRIP STOPS [existing] ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.trip_stops` (
  id          STRING DEFAULT GENERATE_UUID(),
  trip_id     STRING,
  place_id    STRING,
  day         INTEGER NOT NULL,
  time_slot   STRING,
  duration_h  NUMERIC,
  note        STRING,
  order_idx   INTEGER NOT NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
CLUSTER BY trip_id;

-- ─── FEEDBACK [existing] ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.feedback` (
  id              STRING DEFAULT GENERATE_UUID(),
  trip_id         STRING,
  officer_id      STRING,
  overall_rating  INTEGER,
  officer_rating  INTEGER,
  emotions_felt   ARRAY<STRING>,
  raw_feedback    STRING,
  sentiment_score NUMERIC,
  eco_complied    BOOL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
CLUSTER BY trip_id;

-- ─── AIRLINE INTAKE (international) [existing] ────────────────────────────────
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.airline_intake` (
  id              STRING DEFAULT GENERATE_UUID(),
  nationality     STRING NOT NULL,
  destination     STRING NOT NULL,
  travel_window   STRING,
  opted_in        BOOL DEFAULT false,
  profile_id      STRING,
  airline         STRING,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
);

-- ─── PERSON MAPS (learning system) [NEW — missing from live dataset] ─────────
-- person_id uniqueness enforced in app code (SELECT-then-INSERT/MERGE), not DDL.
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.person_maps` (
  id              STRING DEFAULT GENERATE_UUID(),
  person_id       STRING NOT NULL,
  session_count   INTEGER DEFAULT 1,
  places_visited  JSON,
  emotion_history JSON,
  destinations    ARRAY<STRING>,
  interests       ARRAY<STRING>,
  likes           ARRAY<STRING>,        -- accumulated across sessions, deduped
  dislikes        ARRAY<STRING>,        -- accumulated across sessions, deduped
  connection_type_history JSON,         -- {"spiritual":3,"adventure":1} — same accumulation pattern as emotion_history
  budget_pattern  STRING,
  group_type      STRING,
  avg_group_size  INTEGER,
  last_session_id STRING,
  last_trip_id    STRING,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP(),
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP()
)
CLUSTER BY person_id;

-- ─── INCIDENTS (citizen-reported nuisance issues) [NEW — missing from live dataset]
-- severity/status valid-value checks enforced in app code (CHECK constraints unsupported).
CREATE TABLE IF NOT EXISTS `hackothon-500509.bharat_sarthi.incidents` (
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
CLUSTER BY status, state;
