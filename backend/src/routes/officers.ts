import { Router, Request, Response } from 'express';
import { query } from '../db/client';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { state, available } = req.query as Record<string, string>;
  const params: unknown[] = [];
  const conditions: string[] = ['1=1'];

  if (state) {
    params.push(state);
    conditions.push(`LOWER(state) = LOWER(?)`);
  }
  if (available === 'true') {
    conditions.push(`available = true`);
  }

  const rows = await query(
    `SELECT * FROM officers WHERE ${conditions.join(' AND ')} ORDER BY rating DESC`,
    params
  );
  res.json(rows);
}));

export default router;
