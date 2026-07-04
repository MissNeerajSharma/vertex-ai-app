import { Router, Request, Response } from 'express';
import { query, queryOne } from '../db/client';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// GET /api/places
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { state, emotion, group_type } = req.query as Record<string, string>;

  const params: unknown[] = [];
  const conditions: string[] = ['1=1'];

  if (state) {
    params.push(state);
    conditions.push(`LOWER(p.state) = LOWER(?)`);
  }
  if (group_type) {
    params.push(group_type);
    conditions.push(`EXISTS(SELECT 1 FROM UNNEST(p.group_types) AS gt WHERE gt = ?)`);
  }
  if (emotion) {
    params.push(emotion);
    conditions.push(`EXISTS(SELECT 1 FROM UNNEST(p.emotions) AS em WHERE em = ?)`);
  }

  const rows = await query(
    `SELECT p.*, pp.crowd_now, pp.emotion_scores, pp.avg_rating, pp.total_visits, pp.festival_active
     FROM places p
     LEFT JOIN place_profiles pp ON pp.place_id = p.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY pp.avg_rating DESC NULLS LAST`,
    params
  );

  res.json(rows);
}));

// GET /api/places/:id
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const place = await queryOne(
    `SELECT p.*, pp.crowd_now, pp.crowd_forecast, pp.emotion_scores, pp.avg_rating, pp.total_visits, pp.festival_active, pp.artisan_available
     FROM places p
     LEFT JOIN place_profiles pp ON pp.place_id = p.id
     WHERE p.id = ?`,
    [req.params.id]
  );

  if (!place) {
    res.status(404).json({ error: 'Place not found' });
    return;
  }

  res.json(place);
}));

export default router;
