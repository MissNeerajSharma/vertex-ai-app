import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { query, queryOne } from '../db/client';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// GET /api/incidents
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { status, type, state } = req.query;
  const limit = Math.min(parseInt((req.query.limit as string) || '200'), 500);

  let sql = `SELECT * FROM incidents WHERE 1=1`;
  const params: unknown[] = [];

  if (status) { sql += ` AND status = ?`; params.push(status); }
  if (type)   { sql += ` AND type   = ?`; params.push(type); }
  if (state)  { sql += ` AND state  = ?`; params.push(state); }

  sql += ` ORDER BY reported_at DESC LIMIT ?`;
  params.push(limit);

  const rows = await query(sql, params);
  res.json(rows);
}));

// POST /api/incidents — citizen or officer creates incident
router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const { place_id, lat, lng, type, description, severity = 'medium', state, place_name, reported_by = 'citizen' } = req.body;

  if (!lat || !lng || !type) {
    res.status(400).json({ error: 'lat, lng, and type are required' });
    return;
  }

  const incident = {
    id: uuid(),
    place_id: place_id ?? null,
    lat,
    lng,
    type,
    description: description ?? null,
    severity,
    status: 'open',
    reported_by,
    officer_note: null as string | null,
    state: state ?? null,
    place_name: place_name ?? null,
    reported_at: new Date().toISOString(),
    resolved_at: null as string | null,
  };

  await query(
    `INSERT INTO incidents (id, place_id, lat, lng, type, description, severity, status, reported_by, state, place_name, reported_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      incident.id, incident.place_id, incident.lat, incident.lng, incident.type,
      incident.description, incident.severity, incident.status, incident.reported_by,
      incident.state, incident.place_name, incident.reported_at,
    ],
    // place_id/description/state/place_name can be null — BigQuery needs an explicit type then
    [undefined, 'STRING', undefined, undefined, undefined, 'STRING', undefined, undefined, undefined, 'STRING', 'STRING', undefined]
  );

  res.status(201).json(incident);
}));

// PATCH /api/incidents/:id — officer dispatches or resolves
router.patch('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status, officer_note } = req.body;

  if (!status) {
    res.status(400).json({ error: 'status required' });
    return;
  }

  await query(
    `UPDATE incidents
     SET status       = ?,
         officer_note = COALESCE(?, officer_note),
         resolved_at  = CASE WHEN ? = 'resolved' THEN CURRENT_TIMESTAMP() ELSE resolved_at END
     WHERE id = ?`,
    [status, officer_note ?? null, status, id],
    [undefined, 'STRING', undefined, undefined]
  );

  const row = await queryOne(`SELECT * FROM incidents WHERE id = ?`, [id]);
  if (!row) {
    res.status(404).json({ error: 'incident not found' });
    return;
  }
  res.json(row);
}));

export default router;
