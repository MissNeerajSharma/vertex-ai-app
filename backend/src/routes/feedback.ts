import { Router, Request, Response } from 'express';
import { query, queryOne } from '../db/client';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
  const { trip_id, officer_id, overall_rating, officer_rating, emotions_felt, raw_feedback } =
    req.body as {
      trip_id: string;
      officer_id: string;
      overall_rating: number;
      officer_rating: number;
      emotions_felt: string[];
      raw_feedback: string;
    };

  // Simple keyword sentiment
  const positive = ['amazing','great','incredible','love','best','wonderful','excellent','perfect','happy','joy','beautiful','unforgettable'];
  const negative = ['bad','terrible','poor','worst','disappointed','awful','horrible','overcrowded','unsafe'];
  const words = (raw_feedback || '').toLowerCase().split(/\s+/);
  const pos = words.filter((w) => positive.includes(w)).length;
  const neg = words.filter((w) => negative.includes(w)).length;
  const sentiment = Math.min(Math.max((pos - neg) / Math.max(words.length * 0.1, 1), -1), 1);

  // 1. Save feedback
  const rows = await query<{ id: string }>(
    `INSERT INTO feedback (trip_id, officer_id, overall_rating, officer_rating, emotions_felt, raw_feedback, sentiment_score, eco_complied)
     VALUES ($1, $2, $3, $4, $5, $6, $7, true)
     RETURNING id`,
    [trip_id, officer_id, overall_rating, officer_rating, emotions_felt || [], raw_feedback, sentiment]
  );

  // 2. Mark trip completed
  await query(`UPDATE trips SET status = 'completed' WHERE id = $1`, [trip_id]);

  // 3. Update place profiles from trip stops — this closes the feedback loop
  //    Each place visited gets its avg_rating updated and emotion scores nudged
  const stops = await query<{ place_id: string }>(
    `SELECT DISTINCT ts.place_id FROM trip_stops ts WHERE ts.trip_id = $1`,
    [trip_id]
  );

  for (const stop of stops) {
    // Update avg_rating with running average
    await query(
      `UPDATE place_profiles SET
         avg_rating = (avg_rating * total_visits + $1) / (total_visits + 1),
         total_visits = total_visits + 1,
         updated_at = NOW()
       WHERE place_id = $2`,
      [overall_rating, stop.place_id]
    );

    // Nudge emotion scores toward what this visitor actually felt
    if (emotions_felt && emotions_felt.length > 0) {
      const pp = await queryOne<{ emotion_scores: Record<string, number> }>(
        `SELECT emotion_scores FROM place_profiles WHERE place_id = $1`,
        [stop.place_id]
      );

      if (pp) {
        const current = (pp.emotion_scores as Record<string, number>) || {};
        // Bayesian-style nudge: move existing score 5% toward this report
        for (const emotion of emotions_felt) {
          const prev = current[emotion] ?? 0.5;
          current[emotion] = Number((prev * 0.95 + 1 * 0.05).toFixed(3));
        }
        // Decay emotions NOT reported (very small)
        for (const key of Object.keys(current)) {
          if (!emotions_felt.includes(key)) {
            current[key] = Number((current[key] * 0.99).toFixed(3));
          }
        }

        await query(
          `UPDATE place_profiles SET emotion_scores = $1, updated_at = NOW() WHERE place_id = $2`,
          [JSON.stringify(current), stop.place_id]
        );
      }
    }
  }

  // 4. Update officer rating (running average)
  if (officer_rating && officer_id) {
    await query(
      `UPDATE officers SET
         rating = (rating * trips_done + $1) / (trips_done + 1),
         trips_done = trips_done + 1
       WHERE id = $2`,
      [officer_rating, officer_id]
    );
  }

  res.json({ id: rows[0].id });
});

export default router;
