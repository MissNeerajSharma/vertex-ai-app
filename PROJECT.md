# Bharat Sarthi — Project Documentation

## Overview

**Bharat Sarthi** (भारत सारथी) is an AI-powered cultural tourism platform built for India, developed under the Ministry of Tourism. It connects citizens with India's cultural heritage through a conversational AI guide (Sarthi), government-verified local officers, personalised itineraries, and a real-time analytics dashboard for government officials.

The name means "India's Charioteer" — Sarthi guides you through the journey.

---

## System Architecture

### Before — original PoC (PostgreSQL + Ollama)

```
┌─────────────────────────────────────────────────────────┐
│                    CITIZEN APP (port 3000)               │
│          React + TypeScript + Tailwind + Zustand         │
│  Home → Chat (Sarthi AI) → Itinerary → Discover/Map     │
└──────────────────────┬──────────────────────────────────┘
                       │  HTTP + SSE via Vite proxy /api
┌─────────────────────────────────────────────────────────┐
│                   BACKEND (port 4000)                    │
│            Express.js + TypeScript (tsx watch)           │
│  /api/chat  /api/itinerary  /api/person  /api/places     │
│  /api/officers  /api/analytics  /api/incidents  /api/brief│
└──────┬──────────────────────────────────┬───────────────┘
       │ node-postgres (Pool)              │ fetch() HTTP
┌──────▼──────────┐               ┌───────▼───────────────┐
│   PostgreSQL    │               │  Ollama LLM           │
│ bharat_sarthi   │               │  llama3:latest        │
│  (port 5432)    │               │  (port 11434)         │
└─────────────────┘               └───────────────────────┘
┌─────────────────────────────────────────────────────────┐
│                 DASHBOARD (port 5173)                    │
│          React + TypeScript + Recharts + Google Maps     │
│  Overview · Trips · Heatmaps · Officers · Incidents      │
└──────────────────────────────────────────────────────────┘
```

### After — current (BigQuery + Vertex AI)

```
┌─────────────────────────────────────────────────────────┐
│                    CITIZEN APP (port 3000)               │
│          React + TypeScript + Tailwind + Zustand         │
│  Home → Chat (Sarthi AI) → Itinerary → Discover/Map     │
└──────────────────────┬──────────────────────────────────┘
                       │  HTTP + SSE via Vite proxy /api
┌─────────────────────────────────────────────────────────┐
│                   BACKEND (port 4000)                    │
│            Express.js + TypeScript (tsx watch)           │
│  /api/chat  /api/itinerary  /api/person  /api/places     │
│  /api/officers  /api/analytics  /api/incidents  /api/brief│
└──────┬──────────────────────────────────┬───────────────┘
       │ @google-cloud/bigquery            │ @google-cloud/vertexai
┌──────▼───────────────────┐       ┌───────▼───────────────────┐
│   BigQuery               │       │  Vertex AI                │
│ hackothon-500509         │       │  gemini-2.5-pro            │
│ .bharat_sarthi (US)      │       │  (us-central1)             │
└──────────────────────────┘       └────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│                 DASHBOARD (port 3001)                     │
│          React + TypeScript + Recharts + Google Maps     │
│  Overview · Trips · Heatmaps · Officers · Incidents      │
└──────────────────────────────────────────────────────────┘
```

**What changed:** `node-postgres`'s connection pool → BigQuery job queries via `defaultDataset`; local Ollama `fetch()` calls → Vertex AI SDK `startChat()`/`sendMessageStream()`; per-request SQL rewritten from Postgres dialect to BigQuery GoogleSQL (`MERGE` instead of `ON CONFLICT`, `?` positional params instead of `$1`, `UNNEST` instead of array operators). Dashboard port corrected from the stale `5173` to the actual `3001` (`dashboard/vite.config.ts`). Both write paths (BigQuery DML) and Gemini calls currently require a GCP billing account to be linked — see REQUIREMENTS.md / README for current blockers.

---

## Section 1 — Citizen App (Frontend)

**Location:** `frontend/`  
**Tech:** React 18, TypeScript, Vite, Tailwind CSS, Zustand, Axios  
**Port:** 3000  

### Pages

| Route | Page | Purpose |
|---|---|---|
| `/` | `Home.tsx` | Landing — emotion card + state picker, entry point |
| `/onboarding` | `OnboardingPage.tsx` | Wraps ChatWindow for the Sarthi conversation |
| `/itinerary/:trip_id` | `ItineraryPage.tsx` | Shows generated trip + officer + map tabs |
| `/discover` | `DiscoverPage.tsx` | Browse all places with filters |

### Home Page (`frontend/src/pages/Home.tsx`)

The home page has two interactive elements before the user even opens chat:

1. **Emotion cards** — Wonder, Joy, Calm, Festive. Clicking one toggles a ring highlight and stores the selection.
2. **State pills** — 8 Indian states. Clicking one highlights it in saffron.

When the user taps "Start My Journey with Sarthi →", it calls `setInitialContext(emotion, state)` to store both selections in Zustand, then navigates to `/onboarding`. These values are passed to the backend on session start, so Sarthi's opening greeting already references what the user selected — and, for the 4 feeling cards, so does a catalog of real places (see below).

### Sarthi Chat (`frontend/src/components/Chat/ChatWindow.tsx`)

The core citizen-facing component. Key design points:

**Session bootstrapping** — uses a module-level flag `_sessionBootstrapped` (not a React ref) to survive React StrictMode double-mount:
```typescript
let _sessionBootstrapped = false;
```
This prevents Sarthi from greeting the user twice.

**Conversation phases:**
- `idle` → `onboarding` (session started, Sarthi asking questions)
- `onboarding` → `profiled` (LLM emitted `PROFILE_COMPLETE` signal)
- `profiled` → `itinerary` (user clicked generate, trip saved)

**SSE streaming** — messages arrive token by token via `POST /api/chat/stream`. The component reads a `ReadableStream`, accumulates tokens into `streamingMsg.content`, then flushes to the message list on completion.

**Returning user banner** — when `isReturning` is true (backend detected `session_count > 1` for this `person_id`), a warm banner shows above the chat listing their past journey count and destinations.

**Feeling catalog card** — when the citizen picked one of the 4 feelings on Home, `POST /api/chat/start` returns `emotion_catalog`: a small, ranked set of real places (with a Wikimedia image and a cultural note) that fit that feeling, computed live from `places`/`place_profiles` — no hand-curated content required. Rendered as a horizontally-scrolling row of cards at the top of the chat (`emotionCatalog` in `profileStore`), so the citizen sees concrete, grounded options before they've typed a word — and Sarthi's own system prompt is anchored to the same places for the rest of the conversation (Section 4).

**Profile ready banner** — when `phase === 'profiled'`, shows extracted tags (group type, destination, days, emotions) and a "Generate My Journey" button.

### Itinerary Page (`frontend/src/pages/Itinerary.tsx`)

Loaded by `trip_id` from URL. Three tabs:
- **Journey** — LLM-written narrative prose split by day
- **Map** — Google Maps with all stop markers
- **Places** — ordered list of stops

**Officer card** — shown at top with name, languages, rating, and a `tel:` call link.

**Report Issue button** — floating red button opens a modal. Citizen picks the place, issue type (8 categories: overcrowding, litter, safety, noise, etc.), severity (low/medium/high), and optional description. Submits to `POST /api/incidents`. Goes directly to the dashboard's incident heatmap.

### State Management (`frontend/src/store/profileStore.ts`)

Zustand store. Single source of truth for the citizen flow:

```typescript
{
  personId: string,          // UUID from localStorage (survives reloads)
  personHistory: PersonMap,  // loaded from DB on session start
  isReturning: boolean,
  sessionId: string | null,  // chat session UUID
  messages: Message[],       // full conversation history
  phase: 'idle' | 'onboarding' | 'profiled' | 'itinerary',
  profile: {...},            // extracted travel profile
  tripId, narrative, places, officer,
  initialEmotion, initialState  // from Home page selection
}
```

`personId` is generated once via `crypto.randomUUID()` and stored in `localStorage` as `sarthi_person_id`. Every subsequent visit to the app uses the same ID, enabling the person-map learning system.

### API Client (`frontend/src/api/client.ts`)

Thin Axios wrapper. Key calls:

- `chatApi.start(person_id, initial_emotion, initial_state)` — opens session
- `fetch('/api/chat/stream', ...)` — SSE streaming (native fetch, not Axios)
- `itineraryApi.generate(session_id)` — triggers itinerary generation
- `personApi.get(person_id)` — load person map
- `placesApi.list(params)` — discover page

Vite proxy (`vite.config.ts`) routes all `/api` calls to `http://localhost:4000`.

---

## Section 2 — Government Dashboard

**Location:** `dashboard/`  
**Tech:** React 18, TypeScript, Vite, Recharts, @react-google-maps/api  
**Port:** 5173  

### Pages

| Nav | Page | What it shows |
|---|---|---|
| Overview | `Overview.tsx` | Platform stats, emotion radar, trip trend, gov brief |
| Trips | `TripsPage.tsx` | All generated trips with filters |
| Heatmaps | `HeatmapsSideBySide.tsx` | Side-by-side: crowding + emotion heatmaps |
| Officers | `OfficersPage.tsx` | Officer table with rating, availability |
| Incidents | `IncidentsPage.tsx` | Citizen-reported issues with severity map |

### Overview Page (`dashboard/src/pages/Overview.tsx`)

Key cards:
- **Stats row** — total trips, active officers, incidents (from `/api/analytics/overview`)
- **Emotion Distribution radar chart** — has a dropdown "All Places" or any place from DB. When a specific place is selected, uses that place's `emotion_scores` from `place_profiles`. When "All Places", uses overall platform emotion counts.
- **Trip Trend line chart** — trips over time
- **AI Government Brief** — LLM-generated weekly report prose from `/api/brief`

Dropdown data comes from `GET /api/analytics/place-emotions` — returns all places with their `emotion_scores` JSONB column.

### Heatmaps (`dashboard/src/pages/HeatmapsSideBySide.tsx`)

Two Google Maps heatmaps side by side:
- Left: **Crowd density** — weighted by `place_profiles.crowd_now`
- Right: **Emotion intensity** — weighted by aggregated emotion scores

Requires `VITE_GOOGLE_MAPS_API_KEY` in `dashboard/.env.local`.

---

## Section 3 — Backend (API)

**Location:** `backend/src/`  
**Tech:** Express.js, TypeScript, `tsx watch` (hot reload), `node-postgres`  
**Port:** 4000  

### Startup (`backend/src/index.ts`)

`bootstrap()` runs at startup:
1. Auto-creates `person_maps` table if not present (safe for fresh installs)
2. Starts `app.listen(4000)`

### Routes

#### `/api/chat` — `routes/chat.ts`

| Endpoint | What |
|---|---|
| `POST /start` | New session. Accepts `person_id`, `initial_emotion`, `initial_state`. Upserts `person_maps`, generates personalised greeting (returning visitor, or feeling-anchored with real named places, or generic), returns `session_id` + greeting + `is_returning` flag + `emotion_catalog`. |
| `POST /stream` | SSE stream. Client sends `{session_id, message}`. Backend appends user message to DB, builds a system prompt (returning-visitor block + feeling-anchor block, both optional), pipes Gemini's token stream to client. On completion, saves assistant message + triggers profile extraction if `PROFILE_COMPLETE` found. |
| `POST /message` | Non-streaming fallback. Same prompt-building + extraction logic, returns full response at once. |
| `GET /:session_id` | Fetch full session record. |

**`parseJsonColumn()`:** BigQuery JSON-typed columns come back as raw JSON-text strings from the client unless `getQueryResults({ parseJSON: true })` is set (which `db/client.ts` does globally) — this helper is a defensive second layer for JSON we construct/stringify ourselves in JS without a DB round-trip.

#### `/api/itinerary` — `routes/itinerary.ts`

| Endpoint | What |
|---|---|
| `POST /generate` | Takes `session_id`. Loads citizen profile from DB, calls `matchPlaces()` + `matchOfficer()`, calls `generateItinerary()` LLM (weaves in likes/dislikes/connection_type), saves trip. After saving, updates `person_maps` with visited places, merged emotion scores, destination, interests, likes/dislikes, and connection-type history. |
| `GET /:trip_id` | Returns full trip with joined stops + officer. |

#### `/api/person` — `routes/person.ts`

| Endpoint | What |
|---|---|
| `GET /:person_id` | Get or create person map record |
| `GET /:person_id/suggestions` | Returns places ranked by user's emotion history |

#### `/api/emotions` — `routes/emotions.ts`

| Endpoint | What |
|---|---|
| `GET /:emotion/catalog?limit=8&generate=true` | Ranked places for one of the 4 feelings (`wonder\|joy\|calm\|festive`), from the auto-computed `emotion_catalog` view. Fast by default (cached/fallback cultural notes only); `generate=true` lazily writes a Gemini-authored note per place missing one (needs billing). |

#### `/api/analytics` — `routes/analytics.ts`

| Endpoint | What |
|---|---|
| `GET /overview` | Aggregated stats: total/completed trips, officers, eco-compliance rate, trips by state, emotion distribution, top places, monthly trend |
| `GET /officers` | Officer list with trip count + avg feedback rating |
| `GET /places` | Place list with stop count + live profile data |
| `GET /trips` | Recent trips feed (last 50) joined with officer/profile/feedback |
| `GET /heatmap` | Per-place wanted-vs-felt emotion comparison for the dashboard heatmap |
| `GET /place-emotions` | All places with their `emotion_scores` — used for the dashboard dropdown |

#### Other routes

- `GET /api/places` — place list with filters (state, emotion, group_type)
- `GET /api/officers` — officer list (filters: state, available)
- `GET/POST/PATCH /api/incidents` — citizen-reported issues (from Itinerary page; officer dispatch/resolve via PATCH)
- `POST /api/feedback` — trip feedback, updates place emotion scores + officer rating (running average)
- `POST /api/brief/generate` — LLM-generated government weekly brief

### Matching Service (`backend/src/services/matchingService.ts`)

Two key functions:

**`matchPlaces(destination, emotions, groupType, accessibility)`**
1. SQL query: filters places by state/group_type/accessibility
2. Fetches 3× limit candidates (over-sample for re-ranking)
3. Re-ranks by composite score: `emotion_fit × 0.6 + avg_rating × 0.4`
4. Emotion fit uses `place_profiles.emotion_scores` (LLM-scored 0–1) with fallback to tag matching (0.6 weight)

**`matchOfficer(state, languages, accessibility)`**
1. Tries exact state + language match
2. Falls back to any available officer in that state
3. Last resort: any available officer

---

## Section 4 — LLM Integration

**Service:** `backend/src/services/llmService.ts`  
**Model:** `gemini-2.5-pro` (via Vertex AI, `@google-cloud/vertexai` SDK, project `hackothon-500509`, `us-central1`)  

> The `@google-cloud/vertexai` SDK is deprecated (removal June 2026) in favour of `@google/genai` — not yet migrated, tracked as a follow-up.

### Functions

| Function | Purpose |
|---|---|
| `chat(messages, systemPrompt?)` | Non-streaming. Opens a Vertex AI `ChatSession`, returns full string. |
| `chatStream(messages, expressRes, onToken?, systemPrompt?)` | Streaming. Opens SSE on `expressRes`, pipes `chatSession.sendMessageStream()` chunks. Returns full content string when done. |
| `extractProfile(messages)` | Uses a second LLM call with `PROFILE_EXTRACT_SYSTEM` prompt to parse conversation into structured JSON. |
| `generateItinerary(profile, places, officer)` | LLM call to write day-by-day narrative — now also weaves in `likes`/`dislikes`/`connection_type` when present on the profile. |
| `generateGovtBrief(stats)` | LLM call to write government weekly report. |
| `generateEmotionNote(emotion, place)` | Short, cached "why this fits" blurb for the feeling catalog — called lazily/on-demand only (`GET /api/emotions/:emotion/catalog?generate=true`), not on every catalog fetch. |
| `buildSarthiPrompt(history?, feelingContext?)` | Composes the system prompt from up to 3 layers: base prompt + returning-visitor block (accumulated likes/dislikes/connection-type history) + feeling-anchor block (see below). |

### Feeling-Anchored Sessions

When a citizen picks one of the 4 Home-page feelings, `chat_sessions.initial_emotion` stores it and every turn re-derives a `FeelingContext` (the emotion + up to 3 real places from `emotion_catalog`) via `fetchEmotionCatalog()` (`backend/src/services/emotionCatalogService.ts`, shared with `routes/emotions.ts`). `buildSarthiPrompt()` appends a `FEELING-ANCHORED SESSION` block naming those real places, so Sarthi's word choice and suggestions stay anchored to the chosen feeling for the whole conversation — not just the opening line — while still discovering the rest of the profile.

### Sarthi System Prompt

Sarthi's base personality is defined in `SARTHI_SYSTEM_PROMPT`:
- Warm, encouraging, uses Hindi words naturally (Namaste, Ji, acha)
- Collects 7 **core** fields through natural conversation (not a form): destination, emotions wanted, group type/size/ages, interests, budget, travel days, accessibility
- Reads *conviction*, not just answers — group size is only asked directly once the citizen has shown real commitment (named a destination, or a strong emotional pull); if they've already volunteered it naturally ("me and my wife"), Sarthi doesn't ask again
- Captures 3 **bonus** fields opportunistically, never as a dedicated question — likes, dislikes, and connection type (spiritual/adventure/romantic/family-bonding/educational/solitude/festive/aesthetic) — picked up only when they surface while discussing something else, so they add depth without adding conversation turns
- When ≥5 of the 7 core fields are collected, emits `PROFILE_COMPLETE` on its own line — bonus fields never block or extend this
- Responses capped at 100 words

### Profile Extraction

When `PROFILE_COMPLETE` appears in any LLM response, `extractProfile()` is called with the full conversation. It uses a strict JSON-only system prompt to extract:
```json
{
  "group_type": "family|couple|solo|bus",
  "group_size": number,
  "ages": [numbers],
  "home_state": "string",
  "languages": ["Hindi"],
  "interests": ["temples|food|folk art|..."],
  "emotions_wanted": ["wonder|joy|calm|..."],
  "likes": ["specific things they said they love, e.g. 'spicy food', 'sunrise views'"],
  "dislikes": ["specific things they said to avoid, e.g. 'crowds', 'long car rides'"],
  "connection_type": ["spiritual|adventure|romantic|family-bonding|educational|solitude|festive|aesthetic"],
  "budget": "low|mid|high",
  "travel_days": number,
  "accessibility": boolean,
  "destination": "state name"
}
```
`likes`/`dislikes`/`connection_type` are saved to `citizen_profiles` (per-session) and accumulated into `person_maps` (per-person, across sessions — see Section 6) whenever an itinerary is generated.

### SSE Streaming Protocol

The Vertex AI SDK streams response chunks via `chatSession.sendMessageStream()`; the backend re-wraps each chunk into the same custom SSE format the frontend already expects (unchanged since the Ollama era):

```
# Each token:
data: {"token":"Namaste"}\n\n

# When done:
data: {"done":true,"full":"Namaste! Main Sarthi hoon..."}\n\n
```

Frontend reads with `ReadableStream` + `TextDecoder`, splitting on `\n`, filtering lines starting with `data: `.

---

## Section 5 — Database

**DB:** BigQuery (`hackothon-500509.bharat_sarthi`, multi-region `US`)  
**Client:** `@google-cloud/bigquery` — no connection pool; each query runs as its own job against `defaultDataset`  
**Full DDL:** `db/schema.bigquery.sql` (the Postgres original, `db/schema.sql`, is kept only as historical reference)

### Core Tables

**`places`** — India's cultural sites
```sql
id, name, state, lat, lng, category, description, unique_fact,
emotions ARRAY<STRING>,        -- tag array: ["wonder","awe"]
best_times ARRAY<STRING>,
group_types ARRAY<STRING>,     -- ["family","couple","solo"]
accessibility BOOL,
eco_zone BOOL,
asi_protected BOOL
```

**`place_profiles`** — live analytics per place (updates as trips happen)
```sql
place_id STRING,
crowd_now INTEGER,          -- 0-100 crowding score
emotion_scores JSON,        -- {"wonder":0.9,"calm":0.6}
avg_rating NUMERIC,
total_visits INTEGER,
festival_active STRING
```

**`chat_sessions`** — one row per Sarthi conversation
```sql
session_id STRING,
messages JSON,    -- array of {role, content, ts}
phase STRING,     -- "onboarding" | "profiled"
initial_emotion STRING,  -- wonder|joy|calm|festive — anchors the system prompt all session
created_at, updated_at
```

**`citizen_profiles`** — extracted travel profile (one per session)
```sql
session_id STRING,
group_type, group_size, ages ARRAY<INTEGER>,
home_state, languages ARRAY<STRING>,
interests ARRAY<STRING>, emotions_wanted ARRAY<STRING>,
likes ARRAY<STRING>,             -- opportunistic, e.g. "spicy food", "sunrise views"
dislikes ARRAY<STRING>,          -- e.g. "crowds", "long car rides"
connection_type ARRAY<STRING>,   -- spiritual|adventure|romantic|family-bonding|educational|solitude|festive|aesthetic
budget STRING, travel_days INTEGER,
accessibility BOOL, destination STRING,
raw_profile JSON
```

**`trips`** — generated itineraries
```sql
id STRING, profile_id STRING,
title STRING, narrative STRING,
state STRING, emotion_map ARRAY<STRING>,
eco_compliant BOOL,
officer_id STRING
```

**`trip_stops`** — places within a trip, in order
```sql
trip_id STRING, place_id STRING,
day INTEGER, time_slot STRING,
order_idx INTEGER
```

**`officers`** — government-verified cultural guides
```sql
id STRING, name STRING, state STRING,
languages ARRAY<STRING>, specialties ARRAY<STRING>,
rating NUMERIC, phone STRING,
available BOOL, verified BOOL
```

**`incidents`** — citizen-reported issues
```sql
id STRING, place_id STRING,
lat NUMERIC, lng NUMERIC,
type STRING,         -- overcrowding|litter|safety|noise|...
severity STRING,     -- low|medium|high
description STRING,
state STRING, place_name STRING,
reported_by STRING,  -- "citizen"
reported_at TIMESTAMP
```

**`emotion_catalog`** — VIEW, not a table; auto-computed, always in sync with `places`/`place_profiles`
```sql
emotion STRING,        -- wonder|joy|calm|festive
place_id, place_name, state, category, description, unique_fact,
image_url STRING,      -- Wikimedia Commons thumbnail, baked in via CASE (see note below)
avg_rating, total_visits, crowd_now,
emotion_fit NUMERIC,          -- from place_profiles.emotion_scores, tag-match fallback
rank_in_emotion INTEGER       -- RANK() OVER (PARTITION BY emotion ORDER BY emotion_fit DESC, avg_rating DESC)
```
`image_url` is a hardcoded `CASE p.id WHEN ... THEN '<wikimedia url>' ... END` inside the view definition rather than an `UPDATE` on `places.image_url` — the latter is DML, blocked in sandbox mode; a view is DDL, so this works today. Migrate the mapping into `places.image_url` directly once billing is enabled.

**`emotion_notes`** — optional LLM-written "why this fits" blurb per emotion+place, cached
```sql
id STRING, emotion STRING, place_id STRING,
note STRING,
generated_at TIMESTAMP
```

**`person_maps`** — per-device learning profile (auto-created at startup if missing)
```sql
id STRING, person_id STRING,    -- uniqueness enforced in app code, not DDL (BigQuery has no UNIQUE constraint)
session_count INTEGER,
places_visited JSON,       -- [{id,name,state,emotions,visited_at}]
emotion_history JSON,      -- {"wonder":3,"calm":1}
destinations ARRAY<STRING>,
interests ARRAY<STRING>,
likes ARRAY<STRING>,               -- accumulated across sessions, deduped
dislikes ARRAY<STRING>,            -- accumulated across sessions, deduped
connection_type_history JSON,      -- {"spiritual":3,"adventure":1} — same accumulation pattern as emotion_history
budget_pattern STRING,
group_type STRING, avg_group_size INTEGER,
last_session_id STRING, last_trip_id STRING,
created_at, updated_at
```

---

## Section 6 — Person Map (Learning System)

The person-map system gives Sarthi memory across sessions. Each citizen device has a persistent UUID stored in `localStorage` (`sarthi_person_id`). This is the `person_id` that links all their sessions in the database.

### How it builds up

1. **First visit** — `person_maps` row created on `/api/chat/start`
2. **After each trip** — `/api/itinerary/generate` updates the person map:
   - Appends visited places to `places_visited` JSON array
   - Merges emotion scores: increments counts in `emotion_history`
   - Appends destination to `destinations[]`
   - Merges `interests[]`
   - Merges `likes[]` and `dislikes[]` (deduped, no decay — same pattern as `interests[]`)
   - Increments counts in `connection_type_history` (same accumulation pattern as `emotion_history`)
   - Records `group_type` and `avg_group_size`
3. **On return** — `/api/chat/start` checks `session_count > 1`. If true: `is_returning = true`, `person_history` returned to frontend.

### How it personalises

**Greeting** — if returning, Sarthi opens with: "Phir milke bahut khushi hui! Welcome back! Your last journey took you to [destination]..."

**System prompt** — `buildSarthiPrompt(history)` appends a block to the base prompt listing:
- How many sessions they've had
- Past places visited
- Top emotions (sorted by frequency)
- Past destinations
- Typical group type and size
- Accumulated interests
- Things they've loved / wanted to avoid (from `likes`/`dislikes`)
- Their most common connection type (top 2 from `connection_type_history`, sorted by frequency)

This means Sarthi skips re-asking questions it can infer — including group size and known likes/dislikes — and recommends experiences that build on what the person loved before.

**Itinerary narrative** — `generateItinerary()` explicitly weaves the current session's `likes`/`dislikes`/`connection_type` into the day-by-day narrative (mention loved things, work around disliked things, match the emotional register to the connection type) — see Section 4.

**Suggestions** — `GET /api/person/:person_id/suggestions` returns places ranked by the user's `emotion_history` weights.

---

## Section 7 — End-to-End Data Flow

### New citizen creating a journey

```
Home.tsx
  │  User selects emotion "Wonder" + state "Rajasthan"
  │  setInitialContext("Wonder", "Rajasthan")
  │  navigate('/onboarding')
  ▼
ChatWindow.tsx
  │  useEffect fires once (_sessionBootstrapped flag)
  │  chatApi.start(personId, "Wonder", "Rajasthan")
  ▼
POST /api/chat/start
  │  INSERT/UPDATE person_maps (upsert)
  │  Build greeting: "I see you want to feel wonder in Rajasthan..."
  │  INSERT chat_sessions with greeting
  │  UPDATE person_maps.last_session_id + session_count++
  │  Return: { session_id, message, is_returning, person_history }
  ▼
ChatWindow.tsx
  │  setSession(session_id)
  │  addMessage(greeting)
  │  Show "Welcome back" banner if isReturning
  ▼
User types message
  │  addMessage(userMsg)
  │  fetch('/api/chat/stream', {session_id, message})
  ▼
POST /api/chat/stream
  │  Load session.messages from DB (parseMessages handles JSONB)
  │  Append user message, save to DB
  │  buildSarthiPrompt(personHistory) → personalised or base prompt
  │  chatStream(messages, res, ..., systemPrompt)
  │     → Ollama llama3 streams tokens
  │     → Each token: expressRes.write('data: {"token":"..."}\n\n')
  │  Stream ends → save assistant message to DB
  │  If "PROFILE_COMPLETE" in response:
  │     extractProfile(messages) → structured JSON
  │     INSERT citizen_profiles
  ▼
ChatWindow.tsx
  │  Reads SSE tokens → updates streamingMsg.content in real time
  │  On done: flush to message list
  │  If PROFILE_COMPLETE → setPhase('profiled'), show generate button
  ▼
User clicks "Generate My Journey"
  │  itineraryApi.generate(session_id)
  ▼
POST /api/itinerary/generate
  │  Load citizen_profiles for session
  │  matchPlaces(destination, emotions, ...) → ranked places
  │  matchOfficer(state, languages, ...) → best officer
  │  generateItinerary(profile, places, officer) → LLM narrative
  │  INSERT trips + trip_stops
  │  UPDATE person_maps (places, emotions, destinations, interests)
  │  Return: { trip_id, narrative, places, officer }
  ▼
ChatWindow.tsx
  │  setItinerary(trip_id, ...) → phase = 'itinerary'
  │  navigate('/itinerary/:trip_id')
  ▼
ItineraryPage.tsx
  │  itineraryApi.get(trip_id) → render journey/map/places tabs
```

---

## Section 8 — How to Run

### Prerequisites

- Node.js 18+
- PostgreSQL running with database `bharat_sarthi`
- Ollama running: `ollama serve` + `ollama pull llama3`

### Start commands

**Kill all processes first:**
```bash
lsof -ti:4000,3000,5173,5174 | xargs kill -9
```

**Clear old builds:**
```bash
rm -rf backend/dist frontend/dist dashboard/dist dashboard/.vite
```

**Backend:**
```bash
cd backend && npm run dev
# Runs: tsx watch src/index.ts
# Port 4000 — auto-creates person_maps table on start
```

**Frontend (citizen app):**
```bash
cd frontend && npm run dev
# Port 3000
```

**Dashboard:**
```bash
cd dashboard && npm run dev
# Port 5173
```

### Environment variables

**Backend (`backend/.env`):**
```
DATABASE_URL=postgresql://localhost:5432/bharat_sarthi
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=llama3
PORT=4000
```

**Dashboard (`dashboard/.env.local`):**
```
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
```

### Health check
```bash
curl http://localhost:4000/health
# {"status":"ok","model":"llama3"}
```

---

## Section 9 — Key Design Decisions

| Decision | Reason |
|---|---|
| Ollama local LLM | No API cost, data stays private, works offline |
| JSONB for messages | Flexible schema — conversation grows naturally |
| SSE over WebSockets | Simpler server-side, unidirectional stream suits chat |
| Module-level `_sessionBootstrapped` | React StrictMode mounts components twice — useRef resets, module var doesn't |
| `parseMessages()` helper | pg auto-parses JSONB to JS objects; can't blindly `JSON.parse()` an array |
| `person_id` in localStorage | Browser-level identity without requiring login — privacy-preserving |
| Composite ranking (60/40) | Emotion fit matters more than popularity, but cold-start places need rating boost |
| `bootstrap()` auto-creates tables | Fresh installs work without running migrations manually |
