import { Router, Request, Response } from 'express';
import { query, queryOne } from '../db/client';

const router = Router();

// GET /api/incidents
router.get('/', async (req: Request, res: Response) => {
  const { status, type, state } = req.query;
  const limit = Math.min(parseInt((req.query.limit as string) || '200'), 500);

  let sql = `SELECT * FROM incidents WHERE 1=1`;
  const params: unknown[] = [];
  let idx = 1;

  if (status) { sql += ` AND status = $${idx++}`; params.push(status); }
  if (type)   { sql += ` AND type   = $${idx++}`; params.push(type); }
  if (state)  { sql += ` AND state  = $${idx++}`; params.push(state); }

  sql += ` ORDER BY reported_at DESC LIMIT $${idx}`;
  params.push(limit);

  const rows = await query(sql, params);
  res.json(rows);
});

// POST /api/incidents — citizen or officer creates incident
router.post('/', async (req: Request, res: Response) => {
  const { place_id, lat, lng, type, description, severity = 'medium', state, place_name, reported_by = 'citizen' } = req.body;

  if (!lat || !lng || !type) {
    return res.status(400).json({ error: 'lat, lng, and type are required' });
  }

  const row = await queryOne(
    `INSERT INTO incidents (place_id, lat, lng, type, description, severity, state, place_name, reported_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [place_id ?? null, lat, lng, type, description ?? null, severity, state ?? null, place_name ?? null, reported_by]
  );

  res.status(201).json(row);
});

// PATCH /api/incidents/:id — officer dispatches or resolves
router.patch('/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status, officer_note } = req.body;

  if (!status) return res.status(400).json({ error: 'status required' });

  const row = await queryOne(
    `UPDATE incidents
     SET status       = $1,
         officer_note = COALESCE($2, officer_note),
         resolved_at  = CASE WHEN $1 = 'resolved' THEN NOW() ELSE resolved_at END
     WHERE id = $3
     RETURNING *`,
    [status, officer_note ?? null, id]
  );

  if (!row) return res.status(404).json({ error: 'incident not found' });
  res.json(row);
});

export default router;
