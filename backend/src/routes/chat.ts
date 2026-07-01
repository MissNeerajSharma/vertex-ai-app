import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { query, queryOne } from '../db/client';
import { chatStream, chat, extractProfile, buildSarthiPrompt, PersonHistory } from '../services/llmService';
import { ChatMessage } from '../types';

// pg returns JSONB columns as JS objects — handle both string and object
function parseMessages(raw: unknown): ChatMessage[] {
  if (Array.isArray(raw)) return raw as ChatMessage[];
  if (typeof raw === 'string') return JSON.parse(raw) as ChatMessage[];
  return [];
}

const router = Router();

// POST /api/chat/start — new session (accepts optional person_id for personalisation)
router.post('/start', async (req: Request, res: Response) => {
  const { person_id, initial_emotion, initial_state } = req.body as {
    person_id?: string;
    initial_emotion?: string;
    initial_state?: string;
  };
  const sessionId = uuid();

  // Load person history if person_id provided
  let personHistory: PersonHistory | null = null;
  let isReturning = false;

  if (person_id) {
    try {
      await query(
        `INSERT INTO person_maps (person_id) VALUES ($1)
         ON CONFLICT (person_id) DO UPDATE SET updated_at = NOW()`,
        [person_id]
      );

      const pm = await queryOne<PersonHistory & { session_count: number }>(
        `SELECT * FROM person_maps WHERE person_id = $1`,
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

  // Personalised greeting — returning visitor OR emotion/state hint from Home page
  let greetingContent: string;
  if (isReturning && personHistory) {
    greetingContent = `Namaste! 🙏 Phir milke bahut khushi hui! Welcome back, traveller! Your last journey took you to ${
      (personHistory.destinations || []).slice(-1)[0] || 'incredible places'
    } — shall we discover something new together today?`;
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
    `INSERT INTO chat_sessions (session_id, messages, phase) VALUES ($1, $2, 'onboarding')`,
    [sessionId, JSON.stringify([greeting])]
  );

  // Store person_id → session link
  if (person_id) {
    try {
      await query(
        `UPDATE person_maps SET last_session_id = $1, session_count = session_count + 1, updated_at = NOW()
         WHERE person_id = $2`,
        [sessionId, person_id]
      );
    } catch { /* non-fatal */ }
  }

  res.json({ session_id: sessionId, message: greeting, is_returning: isReturning, person_history: personHistory });
});

// POST /api/chat/stream — streaming SSE endpoint
// Client sends {session_id, message}, receives token-by-token SSE stream
router.post('/stream', async (req: Request, res: Response) => {
  const { session_id, message } = req.body as { session_id: string; message: string };

  if (!session_id || !message) {
    res.status(400).json({ error: 'session_id and message required' });
    return;
  }

  const session = await queryOne<{ messages: string; phase: string }>(
    `SELECT messages, phase FROM chat_sessions WHERE session_id = $1`,
    [session_id]
  );

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const messages: ChatMessage[] = parseMessages(session.messages);

  const userMsg: ChatMessage = {
    role: 'user',
    content: message,
    ts: new Date().toISOString(),
  };
  messages.push(userMsg);

  await query(
    `UPDATE chat_sessions SET messages = $1, updated_at = NOW() WHERE session_id = $2`,
    [JSON.stringify(messages), session_id]
  );

  // Load person map for personalized prompt — safe fallback if table missing
  let systemPrompt: string | undefined;
  try {
    const personMap = await queryOne<PersonHistory & { session_count: number }>(
      `SELECT pm.* FROM person_maps pm WHERE pm.last_session_id = $1`,
      [session_id]
    );
    systemPrompt = buildSarthiPrompt(personMap && personMap.session_count > 1 ? personMap : null);
  } catch {
    // person_maps table may not exist yet — use default prompt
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
      `UPDATE chat_sessions SET messages = $1, phase = $2, updated_at = NOW() WHERE session_id = $3`,
      [JSON.stringify(messages), newPhase, session_id]
    );

    if (isComplete) {
      try {
        const extracted = await extractProfile(messages);
        await query(
          `INSERT INTO citizen_profiles
             (session_id, group_type, group_size, ages, home_state, languages, interests,
              emotions_wanted, budget, travel_days, accessibility, destination, raw_profile)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
           ON CONFLICT (session_id) DO UPDATE SET
             group_type = EXCLUDED.group_type, group_size = EXCLUDED.group_size,
             interests = EXCLUDED.interests, emotions_wanted = EXCLUDED.emotions_wanted,
             destination = EXCLUDED.destination, raw_profile = EXCLUDED.raw_profile,
             updated_at = NOW()`,
          [
            session_id,
            extracted.group_type ?? null,
            extracted.group_size ?? null,
            extracted.ages ?? [],
            extracted.home_state ?? null,
            extracted.languages ?? ['Hindi'],
            extracted.interests ?? [],
            extracted.emotions_wanted ?? [],
            extracted.budget ?? 'mid',
            extracted.travel_days ?? null,
            extracted.accessibility ?? false,
            extracted.destination ?? null,
            JSON.stringify(extracted),
          ]
        );
      } catch (e) {
        console.error('Profile extraction failed:', e);
      }
    }
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: 'LLM stream failed' });
    }
  }
});

// POST /api/chat/message — non-streaming fallback
router.post('/message', async (req: Request, res: Response) => {
  const { session_id, message } = req.body as { session_id: string; message: string };

  if (!session_id || !message) {
    res.status(400).json({ error: 'session_id and message required' });
    return;
  }

  const session = await queryOne<{ messages: string; phase: string }>(
    `SELECT messages, phase FROM chat_sessions WHERE session_id = $1`,
    [session_id]
  );

  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  const messages: ChatMessage[] = parseMessages(session.messages);
  const userMsg: ChatMessage = { role: 'user', content: message, ts: new Date().toISOString() };
  messages.push(userMsg);

  const response = await chat(
    messages.map((m) => ({ role: m.role, content: m.content })) as ChatMessage[]
  );

  const assistantMsg: ChatMessage = { role: 'assistant', content: response, ts: new Date().toISOString() };
  messages.push(assistantMsg);

  const isComplete = response.includes('PROFILE_COMPLETE');
  const newPhase = isComplete ? 'profiled' : session.phase;

  await query(
    `UPDATE chat_sessions SET messages = $1, phase = $2, updated_at = NOW() WHERE session_id = $3`,
    [JSON.stringify(messages), newPhase, session_id]
  );

  let profile = null;
  if (isComplete) {
    try {
      const extracted = await extractProfile(messages);
      await query(
        `INSERT INTO citizen_profiles
           (session_id, group_type, group_size, ages, home_state, languages, interests,
            emotions_wanted, budget, travel_days, accessibility, destination, raw_profile)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (session_id) DO UPDATE SET
           group_type = EXCLUDED.group_type, group_size = EXCLUDED.group_size,
           interests = EXCLUDED.interests, emotions_wanted = EXCLUDED.emotions_wanted,
           destination = EXCLUDED.destination, raw_profile = EXCLUDED.raw_profile,
           updated_at = NOW()`,
        [
          session_id,
          extracted.group_type ?? null,
          extracted.group_size ?? null,
          extracted.ages ?? [],
          extracted.home_state ?? null,
          extracted.languages ?? ['Hindi'],
          extracted.interests ?? [],
          extracted.emotions_wanted ?? [],
          extracted.budget ?? 'mid',
          extracted.travel_days ?? null,
          extracted.accessibility ?? false,
          extracted.destination ?? null,
          JSON.stringify(extracted),
        ]
      );
      profile = extracted;
    } catch (e) {
      console.error('Profile extraction failed:', e);
    }
  }

  res.json({ message: assistantMsg, phase: newPhase, profile_ready: isComplete, profile });
});

// GET /api/chat/:session_id
router.get('/:session_id', async (req: Request, res: Response) => {
  const session = await queryOne(
    `SELECT * FROM chat_sessions WHERE session_id = $1`,
    [req.params.session_id]
  );
  if (!session) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(session);
});

export default router;
