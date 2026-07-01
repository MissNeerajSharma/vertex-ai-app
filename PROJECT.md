# Bharat Sarthi — Project Documentation

## Overview

**Bharat Sarthi** (भारत सारथी) is an AI-powered cultural tourism platform built for India, developed under the Ministry of Tourism. It connects citizens with India's cultural heritage through a conversational AI guide (Sarthi), government-verified local officers, personalised itineraries, and a real-time analytics dashboard for government officials.

The name means "India's Charioteer" — Sarthi guides you through the journey.

---

## System Architecture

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

When the user taps "Start My Journey with Sarthi →", it calls `setInitialContext(emotion, state)` to store both selections in Zustand, then navigates to `/onboarding`. These values are passed to the backend on session start, so Sarthi's opening greeting already references what the user selected.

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
| `POST /start` | New session. Accepts `person_id`, `initial_emotion`, `initial_state`. Looks up `person_maps`, generates personalised greeting, returns `session_id` + greeting + `is_returning` flag. |
| `POST /stream` | SSE stream. Client sends `{session_id, message}`. Backend appends user message to DB, builds prompt (personalised if returning user), pipes Ollama token stream to client. On completion, saves assistant message + triggers profile extraction if `PROFILE_COMPLETE` found. |
| `POST /message` | Non-streaming fallback. Same logic, returns full response at once. |
| `GET /:session_id` | Fetch full session record. |

**Critical fix — `parseMessages()`:** PostgreSQL returns JSONB columns as native JS objects. Earlier code used `JSON.parse(session.messages)` which threw when it received an array. The fix:
```typescript
function parseMessages(raw: unknown): ChatMessage[] {
  if (Array.isArray(raw)) return raw as ChatMessage[];
  if (typeof raw === 'string') return JSON.parse(raw) as ChatMessage[];
  return [];
}
```

#### `/api/itinerary` — `routes/itinerary.ts`

| Endpoint | What |
|---|---|
| `POST /generate` | Takes `session_id`. Loads citizen profile from DB, calls `matchPlaces()` + `matchOfficer()`, calls `generateItinerary()` LLM, saves trip. After saving, updates `person_maps` with visited places, merged emotion scores, destination, and interests. |
| `GET /:trip_id` | Returns full trip with joined stops + officer. |

#### `/api/person` — `routes/person.ts`

| Endpoint | What |
|---|---|
| `GET /:person_id` | Get or create person map record |
| `GET /:person_id/suggestions` | Returns places ranked by user's emotion history |

#### `/api/analytics` — `routes/analytics.ts`

| Endpoint | What |
|---|---|
| `GET /overview` | Aggregated stats: total trips, officers, incidents, top states |
| `GET /emotions` | Platform-wide emotion distribution counts |
| `GET /place-emotions` | All places with their `emotion_scores` — used for dashboard dropdown |
| `GET /trips-over-time` | Daily trip counts for line chart |

#### Other routes

- `GET /api/places` — place list with filters (state, emotions, group_type)
- `GET /api/officers` — officer list
- `POST /api/incidents` — citizen-reported issue (from Itinerary page)
- `GET /api/brief` — returns LLM-generated government weekly brief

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
**Model:** `llama3:latest` (via Ollama at `http://localhost:11434`)  

### Functions

| Function | Purpose |
|---|---|
| `chat(messages, systemPrompt?)` | Non-streaming. Sends messages to Ollama, returns full string. |
| `chatStream(messages, expressRes, onToken?, systemPrompt?)` | Streaming. Opens SSE on `expressRes`, pipes Ollama token stream. Returns full content string when done. |
| `extractProfile(messages)` | Uses a second LLM call with `PROFILE_EXTRACT_SYSTEM` prompt to parse conversation into structured JSON. |
| `generateItinerary(profile, places, officer)` | LLM call to write day-by-day narrative. |
| `generateGovtBrief(stats)` | LLM call to write government weekly report. |
| `buildSarthiPrompt(history?)` | Returns personalised system prompt for returning users. |

### Sarthi System Prompt

Sarthi's base personality is defined in `SARTHI_SYSTEM_PROMPT`:
- Warm, encouraging, uses Hindi words naturally (Namaste, Ji, acha)
- Collects 7 profile fields through natural conversation (not a form)
- When ≥5 fields collected, emits `PROFILE_COMPLETE` on its own line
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
  "budget": "low|mid|high",
  "travel_days": number,
  "accessibility": boolean,
  "destination": "state name"
}
```

### SSE Streaming Protocol

Ollama streams NDJSON lines. Backend converts to SSE events:

```
# Each token:
data: {"token":"Namaste"}\n\n

# When done:
data: {"done":true,"full":"Namaste! Main Sarthi hoon..."}\n\n
```

Frontend reads with `ReadableStream` + `TextDecoder`, splitting on `\n`, filtering lines starting with `data: `.

---

## Section 5 — Database

**DB:** PostgreSQL (`bharat_sarthi`)  
**Client:** `node-postgres` with Pool  

### Core Tables

**`places`** — India's cultural sites
```sql
id, name, state, lat, lng, category, description, unique_fact,
emotions TEXT[],        -- tag array: ["wonder","awe"]
best_times TEXT[],
group_types TEXT[],     -- ["family","couple","solo"]
accessibility BOOLEAN,
eco_zone BOOLEAN,
asi_protected BOOLEAN
```

**`place_profiles`** — live analytics per place (updates as trips happen)
```sql
place_id UUID,
crowd_now INTEGER,          -- 0-100 crowding score
emotion_scores JSONB,       -- {"wonder":0.9,"calm":0.6}
avg_rating DECIMAL,
total_visits INTEGER,
festival_active BOOLEAN
```

**`chat_sessions`** — one row per Sarthi conversation
```sql
session_id UUID,
messages JSONB,    -- array of {role, content, ts}
phase TEXT,        -- "onboarding" | "profiled"
created_at, updated_at
```

**`citizen_profiles`** — extracted travel profile (one per session)
```sql
session_id UUID,
group_type, group_size, ages TEXT[],
home_state, languages TEXT[],
interests TEXT[], emotions_wanted TEXT[],
budget TEXT, travel_days INTEGER,
accessibility BOOLEAN, destination TEXT,
raw_profile JSONB
```

**`trips`** — generated itineraries
```sql
id UUID, session_id UUID,
title TEXT, narrative TEXT,
state TEXT, emotion_map TEXT[],
eco_compliant BOOLEAN,
officer_id UUID
```

**`trip_stops`** — places within a trip, in order
```sql
trip_id UUID, place_id UUID,
day INTEGER, time_slot TEXT,
place_name TEXT, place_lat FLOAT, place_lng FLOAT
```

**`officers`** — government-verified cultural guides
```sql
id UUID, name TEXT, state TEXT,
languages TEXT[], specialties TEXT[],
rating DECIMAL, phone TEXT,
available BOOLEAN, verified BOOLEAN
```

**`incidents`** — citizen-reported issues
```sql
id UUID, place_id UUID,
lat FLOAT, lng FLOAT,
type TEXT,         -- overcrowding|litter|safety|noise|...
severity TEXT,     -- low|medium|high
description TEXT,
state TEXT, place_name TEXT,
reported_by TEXT,  -- "citizen"
created_at TIMESTAMPTZ
```

**`person_maps`** — per-device learning profile (auto-created at startup)
```sql
id UUID, person_id TEXT UNIQUE,
session_count INTEGER,
places_visited JSONB,      -- [{id,name,state,emotions,visited_at}]
emotion_history JSONB,     -- {"wonder":3,"calm":1}
destinations TEXT[],
interests TEXT[],
budget_pattern TEXT,
group_type TEXT, avg_group_size INTEGER,
last_session_id TEXT, last_trip_id TEXT,
created_at, updated_at
```

---

## Section 6 — Person Map (Learning System)

The person-map system gives Sarthi memory across sessions. Each citizen device has a persistent UUID stored in `localStorage` (`sarthi_person_id`). This is the `person_id` that links all their sessions in the database.

### How it builds up

1. **First visit** — `person_maps` row created on `/api/chat/start`
2. **After each trip** — `/api/itinerary/generate` updates the person map:
   - Appends visited places to `places_visited` JSONB array
   - Merges emotion scores: increments counts in `emotion_history`
   - Appends destination to `destinations[]`
   - Merges `interests[]`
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

This means Sarthi skips re-asking questions it can infer, and recommends experiences that build on what the person loved before.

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
