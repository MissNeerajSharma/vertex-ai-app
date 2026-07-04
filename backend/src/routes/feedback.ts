import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { query, queryOne, parseJsonColumn } from '../db/client';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.post('/', asyncHandler(async (req: Request, res: Response) => {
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
  const id = uuid();
  await query(
    `INSERT INTO feedback (id, trip_id, officer_id, overall_rating, officer_rating, emotions_felt, raw_feedback, sentiment_score, eco_complied)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, true)`,
    [id, trip_id, officer_id, overall_rating, officer_rating, emotions_felt || [], raw_feedback, sentiment],
    // trip_id/officer_id/ratings/raw_feedback could be omitted by the client — BigQuery needs
    // an explicit type for any null/undefined param, not just empty arrays
    [undefined, 'STRING', 'STRING', 'INT64', 'INT64', ['STRING'], 'STRING', undefined]
  );

  // 2. Mark trip completed
  await query(`UPDATE trips SET status = 'completed' WHERE id = ?`, [trip_id]);

  // 3. Update place profiles from trip stops — this closes the feedback loop
  //    Each place visited gets its avg_rating updated and emotion scores nudged
  const stops = await query<{ place_id: string }>(
    `SELECT DISTINCT ts.place_id FROM trip_stops ts WHERE ts.trip_id = ?`,
    [trip_id]
  );

  for (const stop of stops) {
    // Update avg_rating with running average
    await query(
      `UPDATE place_profiles SET
         avg_rating = (avg_rating * total_visits + ?) / (total_visits + 1),
         total_visits = total_visits + 1,
         updated_at = CURRENT_TIMESTAMP()
       WHERE place_id = ?`,
      [overall_rating, stop.place_id],
      ['INT64', undefined]
    );

    // Nudge emotion scores toward what this visitor actually felt
    if (emotions_felt && emotions_felt.length > 0) {
      const pp = await queryOne<{ emotion_scores: Record<string, number> }>(
        `SELECT emotion_scores FROM place_profiles WHERE place_id = ?`,
        [stop.place_id]
      );

      if (pp) {
        const current = parseJsonColumn<Record<string, number>>(pp.emotion_scores, {});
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
          `UPDATE place_profiles SET emotion_scores = PARSE_JSON(?), updated_at = CURRENT_TIMESTAMP() WHERE place_id = ?`,
          [JSON.stringify(current), stop.place_id]
        );
      }
    }
  }

  // 4. Update officer rating (running average)
  if (officer_rating && officer_id) {
    await query(
      `UPDATE officers SET
         rating = (rating * trips_done + ?) / (trips_done + 1),
         trips_done = trips_done + 1
       WHERE id = ?`,
      [officer_rating, officer_id]
    );
  }

  res.json({ id });
}));

export default router;
