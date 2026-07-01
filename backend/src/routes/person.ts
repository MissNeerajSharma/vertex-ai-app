import { Router, Request, Response } from 'express';
import { query, queryOne } from '../db/client';

const router = Router();

// GET /api/person/:person_id — get or create person map
router.get('/:person_id', async (req: Request, res: Response) => {
  const { person_id } = req.params;

  let person = await queryOne(
    `SELECT * FROM person_maps WHERE person_id = $1`,
    [person_id]
  );

  if (!person) {
    person = await queryOne(
      `INSERT INTO person_maps (person_id) VALUES ($1) RETURNING *`,
      [person_id]
    );
  }

  res.json(person);
});

// GET /api/person/:person_id/suggestions — top places ranked by person's emotion history
router.get('/:person_id/suggestions', async (req: Request, res: Response) => {
  const { person_id } = req.params;

  const person = await queryOne<{
    emotion_history: Record<string, number>;
    destinations: string[];
    places_visited: Array<{ id: string }>;
  }>(`SELECT emotion_history, destinations, places_visited FROM person_maps WHERE person_id = $1`, [person_id]);

  if (!person) {
    res.json([]);
    return;
  }

  const visitedIds = ((person.places_visited as Array<{ id: string }>) || []).map((p) => p.id);
  const topEmotions = Object.entries((person.emotion_history as Record<string, number>) || {})
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([e]) => e);

  const suggestions = await query(
    `SELECT p.*, pp.avg_rating, pp.total_visits, pp.emotion_scores, pp.crowd_now
     FROM places p
     LEFT JOIN place_profiles pp ON pp.place_id = p.id
     WHERE ($1::uuid[] IS NULL OR p.id != ALL($1::uuid[]))
       AND ($2::text[] = '{}' OR p.emotions && $2::text[])
     ORDER BY pp.total_visits DESC NULLS LAST
     LIMIT 6`,
    [
      visitedIds.length > 0 ? visitedIds : null,
      topEmotions,
    ]
  );

  res.json(suggestions);
});

export default router;
