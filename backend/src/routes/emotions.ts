import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { query } from '../db/client';
import { generateEmotionNote } from '../services/llmService';
import { asyncHandler } from '../utils/asyncHandler';
import { VALID_EMOTIONS, fetchEmotionCatalog } from '../services/emotionCatalogService';

const router = Router();

// GET /api/emotions/:emotion/catalog?limit=8&generate=true
// Ranked places for one of the 4 feelings, auto-computed from places.emotions / place_profiles.emotion_scores
// (see db/schema.bigquery.sql's emotion_catalog view). Fast by default — cultural notes come from the
// emotion_notes cache or fall back to the place's own description/unique_fact. Pass generate=true to
// have missing notes lazily written by Gemini and cached (costs an LLM call per missing note, and needs
// billing enabled — falls back cleanly if it fails).
router.get('/:emotion/catalog', asyncHandler(async (req: Request, res: Response) => {
  const emotion = req.params.emotion.toLowerCase();
  if (!VALID_EMOTIONS.includes(emotion)) {
    res.status(400).json({ error: `emotion must be one of: ${VALID_EMOTIONS.join(', ')}` });
    return;
  }

  const limit = Math.min(parseInt((req.query.limit as string) || '8'), 20);
  const shouldGenerate = req.query.generate === 'true';

  const entries = await fetchEmotionCatalog(emotion, limit);

  let notesByPlace: Record<string, string> = {};
  if (entries.length > 0) {
    const placeIds = entries.map((e) => e.place_id);
    const notes = await query<{ place_id: string; note: string }>(
      `SELECT place_id, note FROM emotion_notes WHERE emotion = ? AND place_id IN UNNEST(?)`,
      [emotion, placeIds],
      [undefined, ['STRING']]
    );
    notesByPlace = Object.fromEntries(notes.map((n) => [n.place_id, n.note]));
  }

  const catalog = await Promise.all(
    entries.map(async (e) => {
      let culturalNote = notesByPlace[e.place_id];
      let source: 'cached' | 'generated' | 'fallback' = culturalNote ? 'cached' : 'fallback';

      if (!culturalNote && shouldGenerate) {
        try {
          culturalNote = await generateEmotionNote(emotion, e);
          source = 'generated';
          // Best-effort cache write — DML, currently blocked without billing; swallow and keep the note anyway.
          query(
            `INSERT INTO emotion_notes (id, emotion, place_id, note) VALUES (?, ?, ?, ?)`,
            [uuid(), emotion, e.place_id, culturalNote]
          ).catch(() => {});
        } catch {
          source = 'fallback';
        }
      }

      return {
        ...e,
        cultural_note: culturalNote || e.unique_fact || e.description || '',
        note_source: source,
      };
    })
  );

  res.json({ emotion, catalog });
}));

export default router;
