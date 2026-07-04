import { Router, Request, Response } from 'express';
import { query, queryOne, parseJsonColumn } from '../db/client';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// GET /api/person/:person_id — get or create person map
router.get('/:person_id', asyncHandler(async (req: Request, res: Response) => {
  const { person_id } = req.params;

  let person = await queryOne(
    `SELECT * FROM person_maps WHERE person_id = ?`,
    [person_id]
  );

  if (!person) {
    await query(
      `INSERT INTO person_maps (person_id, session_count) VALUES (?, 1)`,
      [person_id]
    );
    person = await queryOne(`SELECT * FROM person_maps WHERE person_id = ?`, [person_id]);
  }

  res.json(person);
}));

// GET /api/person/:person_id/suggestions — top places ranked by person's emotion history
router.get('/:person_id/suggestions', asyncHandler(async (req: Request, res: Response) => {
  const { person_id } = req.params;

  const person = await queryOne<{
    emotion_history: unknown;
    destinations: string[];
    places_visited: unknown;
  }>(`SELECT emotion_history, destinations, places_visited FROM person_maps WHERE person_id = ?`, [person_id]);

  if (!person) {
    res.json([]);
    return;
  }

  const visited = parseJsonColumn<Array<{ id: string }>>(person.places_visited, []);
  const emotionHistory = parseJsonColumn<Record<string, number>>(person.emotion_history, {});
  const visitedIds = visited.map((p) => p.id);
  const topEmotions = Object.entries(emotionHistory)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([e]) => e);

  const conditions: string[] = ['1=1'];
  const params: unknown[] = [];
  const types: Array<string | string[] | undefined> = [];

  if (visitedIds.length > 0) {
    conditions.push(`p.id NOT IN UNNEST(?)`);
    params.push(visitedIds);
    types.push(['STRING']);
  }
  if (topEmotions.length > 0) {
    conditions.push(`EXISTS(SELECT 1 FROM UNNEST(p.emotions) AS em WHERE em IN UNNEST(?))`);
    params.push(topEmotions);
    types.push(['STRING']);
  }

  const suggestions = await query(
    `SELECT p.*, pp.avg_rating, pp.total_visits, pp.emotion_scores, pp.crowd_now
     FROM places p
     LEFT JOIN place_profiles pp ON pp.place_id = p.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY pp.total_visits DESC NULLS LAST
     LIMIT 6`,
    params,
    types
  );

  res.json(suggestions);
}));

export default router;
