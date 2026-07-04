import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { query, queryOne, parseJsonColumn } from '../db/client';
import { chatStream, chat, extractProfile, buildSarthiPrompt, PersonHistory, FeelingContext } from '../services/llmService';
import { ChatMessage } from '../types';
import { asyncHandler } from '../utils/asyncHandler';
import { VALID_EMOTIONS, fetchEmotionCatalog, EmotionCatalogEntry } from '../services/emotionCatalogService';

const router = Router();

function toFeelingContext(emotion: string, catalog: EmotionCatalogEntry[]): FeelingContext {
  return {
    emotion,
    catalogHighlights: catalog.map((c) => ({
      place_name: c.place_name,
      state: c.state,
      cultural_note: c.unique_fact || c.description,
    })),
  };
}

// BigQuery has no ON CONFLICT — MERGE is the upsert equivalent. Shared by /stream and /message
// since either can be the request that completes profiling.
async function upsertCitizenProfile(session_id: string, extracted: Record<string, unknown>): Promise<void> {
  const values = [
    extracted.group_type ?? null,
    extracted.group_size ?? null,
    extracted.ages ?? [],
    extracted.home_state ?? null,
    extracted.languages ?? ['Hindi'],
    extracted.interests ?? [],
    extracted.emotions_wanted ?? [],
    extracted.likes ?? [],
    extracted.dislikes ?? [],
    extracted.connection_type ?? [],
    extracted.budget ?? 'mid',
    extracted.travel_days ?? null,
    extracted.accessibility ?? false,
    extracted.destination ?? null,
  ];
  // BigQuery requires an explicit type for any null-valued param too, not just empty arrays —
  // group_type/group_size/home_state/travel_days/destination can all be null here.
  const valueTypes = [
    'STRING', 'INT64', ['INT64'], 'STRING', ['STRING'], ['STRING'], ['STRING'],
    ['STRING'], ['STRING'], ['STRING'], undefined, 'INT64', undefined, 'STRING',
  ];
  const rawProfile = JSON.stringify(extracted);

  await query(
    `MERGE citizen_profiles T
     USING (SELECT ? AS session_id) S
     ON T.session_id = S.session_id
     WHEN MATCHED THEN UPDATE SET
       group_type = ?, group_size = ?, ages = ?, home_state = ?, languages = ?,
       interests = ?, emotions_wanted = ?, likes = ?, dislikes = ?, connection_type = ?,
       budget = ?, travel_days = ?, accessibility = ?, destination = ?,
       raw_profile = PARSE_JSON(?), updated_at = CURRENT_TIMESTAMP()
     WHEN NOT MATCHED THEN INSERT
       (session_id, group_type, group_size, ages, home_state, languages, interests,
        emotions_wanted, likes, dislikes, connection_type, budget, travel_days,
        accessibility, destination, raw_profile, created_at, updated_at)
       VALUES (S.session_id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, PARSE_JSON(?), CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP())`,
    [session_id, ...values, rawProfile, ...values, rawProfile],
    [undefined, ...valueTypes, undefined, ...valueTypes, undefined]
  );
}

// POST /api/chat/start — new session (accepts optional person_id for personalisation)
router.post('/start', asyncHandler(async (req: Request, res: Response) => {
  const { person_id, initial_emotion, initial_state } = req.body as {
    person_id?: string;
    initial_emotion?: string;
    initial_state?: string;
  };
  const sessionId = uuid();
  const emotion = initial_emotion && VALID_EMOTIONS.includes(initial_emotion.toLowerCase())
    ? initial_emotion.toLowerCase()
    : null;

  // Fast, LLM-free — just the auto-computed view. Used for both the greeting and the response payload.
  const catalog = emotion ? await fetchEmotionCatalog(emotion, 4) : [];

  // Load person history if person_id provided
  let personHistory: PersonHistory | null = null;
  let isReturning = false;

  if (person_id) {
    try {
      await query(
        `MERGE person_maps T
         USING (SELECT ? AS person_id) S
         ON T.person_id = S.person_id
         WHEN MATCHED THEN UPDATE SET updated_at = CURRENT_TIMESTAMP()
         WHEN NOT MATCHED THEN INSERT (person_id, session_count, created_at, updated_at)
           VALUES (S.person_id, 1, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP())`,
        [person_id]
      );

      const pm = await queryOne<PersonHistory & { session_count: number }>(
        `SELECT * FROM person_maps WHERE person_id = ?`,
        [person_id]
      );

      if (pm && pm.session_count > 1) {
        personHistory = pm;
        isReturning = true;
      }
    } catch {
      // person_maps table not ready yet — proceed with default greeting
    }
  }

  // Personalised greeting — returning visitor, feeling-anchored (real named places), or generic
  let greetingContent: string;
  if (isReturning && personHistory) {
    greetingContent = `Namaste! 🙏 Phir milke bahut khushi hui! Welcome back, traveller! Your last journey took you to ${
      (personHistory.destinations || []).slice(-1)[0] || 'incredible places'
    } — shall we discover something new together today?`;
  } else if (emotion && catalog.length > 0) {
    const named = catalog.slice(0, 2).map((c) => `${c.place_name} in ${c.state}`).join(' or ');
    greetingContent = `Namaste! Main Sarthi hoon 🙏 I see you want to feel ${emotion}${initial_state ? ` in ${initial_state}` : ''} — beautiful choice! Places like ${named} capture that feeling perfectly. To craft your journey there, tell me: who is joining you? Just you, or will family or friends be coming along?`;
  } else if (initial_emotion || initial_state) {
    const emotionPart = initial_emotion ? `feel ${initial_emotion.toLowerCase()}` : 'explore India';
    const statePart = initial_state ? ` in ${initial_state}` : '';
    greetingContent = `Namaste! Main Sarthi hoon 🙏 I see you want to ${emotionPart}${statePart} — what a beautiful choice! To craft your perfect journey, tell me: who is joining you? Just you, or will family or friends be coming along?`;
  } else {
    greetingContent = 'Namaste! Main Sarthi hoon 🙏 Aapka swagat hai! I help families discover India\'s incredible cultural heritage. Who is joining you on this journey — just you, or will family or friends be coming along?';
  }

  const greeting: ChatMessage = {
    role: 'assistant',
    content: greetingContent,
    ts: new Date().toISOString(),
  };

  await query(
    `INSERT INTO chat_sessions (session_id, messages, phase, initial_emotion) VALUES (?, PARSE_JSON(?), 'onboarding', ?)`,
    [sessionId, JSON.stringify([greeting]), emotion],
    [undefined, undefined, 'STRING']
  );

  // Store person_id → session link
  if (person_id) {
    try {
      await query(
        `UPDATE person_maps SET last_session_id = ?, session_count = session_count + 1, updated_at = CURRENT_TIMESTAMP()
         WHERE person_id = ?`,
        [sessionId, person_id]
      );
    } catch { /* non-fatal */ }
  }

  res.json({
    session_id: sessionId,
    message: greeting,
    is_returning: isReturning,
    person_history: personHistory,
    emotion_catalog: catalog,
  });
}));

// POST /api/chat/stream — streaming SSE endpoint
// Client sends {session_id, message}, receives token-by-token SSE stream
router.post('/stream', asyncHandler(async (req: Request, res: Response) => {
  const { session_id, message } = req.body as { session_id: string; message: string };

  if (!session_id || !message) {
    res.status(400).json({ error: 'session_id and message required' });
    return;
  }

  const session = await queryOne<{ messages: unknown; phase: string; initial_emotion: string | null }>(
    `SELECT messages, phase, initial_emotion FROM chat_sessions WHERE session_id = ?`,
    [session_id]
  );

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const messages: ChatMessage[] = parseJsonColumn<ChatMessage[]>(session.messages, []);

  const userMsg: ChatMessage = {
    role: 'user',
    content: message,
    ts: new Date().toISOString(),
  };
  messages.push(userMsg);

  await query(
    `UPDATE chat_sessions SET messages = PARSE_JSON(?), updated_at = CURRENT_TIMESTAMP() WHERE session_id = ?`,
    [JSON.stringify(messages), session_id]
  );

  // Feeling-anchor the system prompt for the whole conversation, not just the greeting
  let feelingContext: FeelingContext | undefined;
  if (session.initial_emotion) {
    try {
      const catalog = await fetchEmotionCatalog(session.initial_emotion, 3);
      feelingContext = toFeelingContext(session.initial_emotion, catalog);
    } catch {
      // emotion_catalog view unavailable — proceed without it
    }
  }

  // Load person map for personalized prompt — safe fallback if table missing. Feeling anchor
  // (if any) always applies, even if the person_map lookup itself fails.
  let systemPrompt: string | undefined = buildSarthiPrompt(null, feelingContext);
  try {
    const personMap = await queryOne<PersonHistory & { session_count: number }>(
      `SELECT pm.* FROM person_maps pm WHERE pm.last_session_id = ?`,
      [session_id]
    );
    systemPrompt = buildSarthiPrompt(personMap && personMap.session_count > 1 ? personMap : null, feelingContext);
  } catch {
    // person_maps table may not exist yet — feeling-anchored/default prompt already set above
  }

  // Stream LLM response — res is taken over by SSE
  const llmMessages = messages.map((m) => ({ role: m.role, content: m.content })) as ChatMessage[];

  try {
    const fullResponse = await chatStream(llmMessages, res, undefined, systemPrompt);

    // After stream ends, persist assistant message + check if complete
    const assistantMsg: ChatMessage = {
      role: 'assistant',
      content: fullResponse,
      ts: new Date().toISOString(),
    };
    messages.push(assistantMsg);

    const isComplete = fullResponse.includes('PROFILE_COMPLETE');
    const newPhase = isComplete ? 'profiled' : session.phase;

    await query(
      `UPDATE chat_sessions SET messages = PARSE_JSON(?), phase = ?, updated_at = CURRENT_TIMESTAMP() WHERE session_id = ?`,
      [JSON.stringify(messages), newPhase, session_id]
    );

    if (isComplete) {
      try {
        const extracted = await extractProfile(messages);
        await upsertCitizenProfile(session_id, extracted);
      } catch (e) {
        console.error('Profile extraction failed:', e);
      }
    }
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: 'LLM stream failed' });
    }
  }
}));

// POST /api/chat/message — non-streaming fallback
router.post('/message', asyncHandler(async (req: Request, res: Response) => {
  const { session_id, message } = req.body as { session_id: string; message: string };

  if (!session_id || !message) {
    res.status(400).json({ error: 'session_id and message required' });
    return;
  }

  const session = await queryOne<{ messages: unknown; phase: string; initial_emotion: string | null }>(
    `SELECT messages, phase, initial_emotion FROM chat_sessions WHERE session_id = ?`,
    [session_id]
  );

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const messages: ChatMessage[] = parseJsonColumn<ChatMessage[]>(session.messages, []);
  const userMsg: ChatMessage = { role: 'user', content: message, ts: new Date().toISOString() };
  messages.push(userMsg);

  let feelingContext: FeelingContext | undefined;
  if (session.initial_emotion) {
    try {
      const catalog = await fetchEmotionCatalog(session.initial_emotion, 3);
      feelingContext = toFeelingContext(session.initial_emotion, catalog);
    } catch {
      // emotion_catalog view unavailable — proceed without it
    }
  }

  let systemPrompt: string | undefined = buildSarthiPrompt(null, feelingContext);
  try {
    const personMap = await queryOne<PersonHistory & { session_count: number }>(
      `SELECT pm.* FROM person_maps pm WHERE pm.last_session_id = ?`,
      [session_id]
    );
    systemPrompt = buildSarthiPrompt(personMap && personMap.session_count > 1 ? personMap : null, feelingContext);
  } catch {
    // person_maps table may not exist yet — feeling-anchored/default prompt already set above
  }

  const response = await chat(
    messages.map((m) => ({ role: m.role, content: m.content })) as ChatMessage[],
    systemPrompt
  );

  const assistantMsg: ChatMessage = { role: 'assistant', content: response, ts: new Date().toISOString() };
  messages.push(assistantMsg);

  const isComplete = response.includes('PROFILE_COMPLETE');
  const newPhase = isComplete ? 'profiled' : session.phase;

  await query(
    `UPDATE chat_sessions SET messages = PARSE_JSON(?), phase = ?, updated_at = CURRENT_TIMESTAMP() WHERE session_id = ?`,
    [JSON.stringify(messages), newPhase, session_id]
  );

  let profile = null;
  if (isComplete) {
    try {
      const extracted = await extractProfile(messages);
      await upsertCitizenProfile(session_id, extracted);
      profile = extracted;
    } catch (e) {
      console.error('Profile extraction failed:', e);
    }
  }

  res.json({ message: assistantMsg, phase: newPhase, profile_ready: isComplete, profile });
}));

// GET /api/chat/:session_id
router.get('/:session_id', asyncHandler(async (req: Request, res: Response) => {
  const session = await queryOne(
    `SELECT * FROM chat_sessions WHERE session_id = ?`,
    [req.params.session_id]
  );
  if (!session) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(session);
}));

export default router;
