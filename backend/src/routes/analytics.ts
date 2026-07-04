import { Router, Request, Response } from 'express';
import { query, parseJsonColumn } from '../db/client';
import { AnalyticsOverview } from '../types';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// GET /api/analytics/overview
router.get('/overview', asyncHandler(async (_req: Request, res: Response) => {
  const [tripsRow, officersRow, feedbackRow, statesRow, emotionsRow, topPlacesRow, monthlyRow] =
    await Promise.all([
      query<{ total: string; completed: string; eco: string; active_profiles: string }>(
        `SELECT
           COUNT(*) as total,
           COUNTIF(status='completed') as completed,
           COUNTIF(eco_compliant=true) as eco,
           (SELECT COUNT(*) FROM citizen_profiles) as active_profiles
         FROM trips`
      ),
      query<{ total: string; avg_rating: string }>(
        `SELECT COUNT(*) as total, ROUND(AVG(rating), 2) as avg_rating FROM officers WHERE available=true`
      ),
      query<{ avg_overall: string; avg_officer: string }>(
        `SELECT ROUND(AVG(overall_rating), 2) as avg_overall, ROUND(AVG(officer_rating), 2) as avg_officer FROM feedback`
      ),
      query<{ state: string; count: string }>(
        `SELECT state, COUNT(*) as count FROM trips GROUP BY state ORDER BY count DESC LIMIT 10`
      ),
      query<{ emotion: string; cnt: string }>(
        `SELECT emotion, COUNT(*) as cnt
         FROM trips, UNNEST(emotion_map) AS emotion
         GROUP BY emotion ORDER BY cnt DESC`
      ),
      query<{ name: string; visits: string; state: string }>(
        `SELECT p.name, pp.total_visits as visits, p.state FROM places p
         LEFT JOIN place_profiles pp ON pp.place_id = p.id
         ORDER BY pp.total_visits DESC NULLS LAST LIMIT 8`
      ),
      query<{ month: string; count: string }>(
        `SELECT month, count FROM (
           SELECT
             FORMAT_TIMESTAMP('%b %y', created_at) as month,
             TIMESTAMP_TRUNC(created_at, MONTH) as month_start,
             COUNT(*) as count
           FROM trips
           WHERE created_at > TIMESTAMP(DATETIME_SUB(CURRENT_DATETIME(), INTERVAL 12 MONTH))
           GROUP BY month, month_start
         )
         ORDER BY month_start`
      ),
    ]);

  const trips = tripsRow[0];
  const total = parseInt(trips?.total ?? '0');
  const eco = parseInt(trips?.eco ?? '0');

  const overview: AnalyticsOverview = {
    total_trips: total,
    completed_trips: parseInt(trips?.completed ?? '0'),
    active_families: parseInt(trips?.active_profiles ?? '0'),
    total_officers: parseInt(officersRow[0]?.total ?? '0'),
    avg_rating: parseFloat(feedbackRow[0]?.avg_overall ?? '0'),
    eco_compliance_rate: total > 0 ? Math.round((eco / total) * 100) : 0,
    trips_by_state: statesRow.map((r) => ({ state: r.state, count: parseInt(r.count) })),
    emotions_distribution: Object.fromEntries(
      emotionsRow.map((r) => [r.emotion, parseInt(r.cnt)])
    ),
    top_places: topPlacesRow.map((r) => ({ name: r.name, visits: parseInt(r.visits ?? '0'), state: r.state })),
    monthly_trips: monthlyRow.map((r) => ({ month: r.month, count: parseInt(r.count) })),
  };

  res.json(overview);
}));

// GET /api/analytics/officers
router.get('/officers', asyncHandler(async (_req: Request, res: Response) => {
  const rows = await query(
    `WITH trip_counts AS (
       SELECT officer_id, COUNT(*) as trip_count
       FROM trips WHERE officer_id IS NOT NULL GROUP BY officer_id
     ),
     feedback_stats AS (
       SELECT officer_id, ROUND(AVG(officer_rating), 2) as avg_feedback_rating, COUNT(*) as feedback_count
       FROM feedback WHERE officer_id IS NOT NULL GROUP BY officer_id
     )
     SELECT
       o.*,
       COALESCE(tc.trip_count, 0) as trip_count,
       fs.avg_feedback_rating,
       COALESCE(fs.feedback_count, 0) as feedback_count
     FROM officers o
     LEFT JOIN trip_counts tc ON tc.officer_id = o.id
     LEFT JOIN feedback_stats fs ON fs.officer_id = o.id
     ORDER BY fs.avg_feedback_rating DESC NULLS LAST`
  );
  res.json(rows);
}));

// GET /api/analytics/places
router.get('/places', asyncHandler(async (_req: Request, res: Response) => {
  const rows = await query(
    `WITH stop_counts AS (
       SELECT place_id, COUNT(*) as stop_count
       FROM trip_stops GROUP BY place_id
     )
     SELECT
       p.*,
       pp.crowd_now,
       pp.emotion_scores,
       pp.avg_rating,
       pp.total_visits,
       pp.festival_active,
       COALESCE(sc.stop_count, 0) as stop_count
     FROM places p
     LEFT JOIN place_profiles pp ON pp.place_id = p.id
     LEFT JOIN stop_counts sc ON sc.place_id = p.id
     ORDER BY pp.total_visits DESC NULLS LAST`
  );
  res.json(rows);
}));

// GET /api/analytics/trips — recent trips feed
router.get('/trips', asyncHandler(async (_req: Request, res: Response) => {
  const rows = await query(
    `SELECT
       t.*,
       o.name as officer_name,
       o.rating as officer_rating,
       cp.group_type,
       cp.group_size,
       cp.home_state,
       f.overall_rating as feedback_rating,
       f.emotions_felt
     FROM trips t
     LEFT JOIN officers o ON o.id = t.officer_id
     LEFT JOIN citizen_profiles cp ON cp.id = t.profile_id
     LEFT JOIN feedback f ON f.trip_id = t.id
     ORDER BY t.created_at DESC
     LIMIT 50`
  );
  res.json(rows);
}));

// GET /api/analytics/heatmap — per-place emotion data for heatmap
router.get('/heatmap', asyncHandler(async (_req: Request, res: Response) => {
  const rows = await query<Record<string, unknown>>(`
    WITH place_wanted AS (
      SELECT
        ts.place_id,
        ARRAY_AGG(DISTINCT w IGNORE NULLS) AS wanted_emotions,
        COUNT(DISTINCT ts.trip_id) AS trip_count
      FROM trip_stops ts
      JOIN trips t ON t.id = ts.trip_id
      JOIN citizen_profiles cp ON cp.id = t.profile_id
      CROSS JOIN UNNEST(cp.emotions_wanted) AS w
      GROUP BY ts.place_id
    ),
    place_felt AS (
      SELECT
        ts.place_id,
        ARRAY_AGG(DISTINCT fe IGNORE NULLS) AS felt_emotions,
        ROUND(AVG(f.sentiment_score), 2)   AS avg_sentiment,
        ROUND(AVG(f.overall_rating), 2)    AS avg_feedback_rating,
        COUNT(DISTINCT f.id)               AS feedback_count
      FROM trip_stops ts
      JOIN trips t ON t.id = ts.trip_id
      LEFT JOIN feedback f ON f.trip_id = t.id
      CROSS JOIN UNNEST(f.emotions_felt) AS fe
      GROUP BY ts.place_id
    )
    SELECT
      p.id,
      p.name,
      p.state,
      CAST(p.lat AS FLOAT64) AS lat,
      CAST(p.lng AS FLOAT64) AS lng,
      p.category,
      p.emotions     AS emotion_tags,
      p.eco_zone,
      pp.total_visits,
      pp.avg_rating,
      pp.emotion_scores,
      pp.crowd_now,
      COALESCE(pw.wanted_emotions, ARRAY<STRING>[])  AS wanted_emotions,
      COALESCE(pf.felt_emotions,   ARRAY<STRING>[])  AS felt_emotions,
      COALESCE(pf.avg_sentiment,   0)     AS avg_sentiment,
      COALESCE(pf.avg_feedback_rating, pp.avg_rating, 0) AS avg_feedback_rating,
      COALESCE(pf.feedback_count,  0)     AS feedback_count,
      COALESCE(pw.trip_count,      0)     AS trip_count
    FROM places p
    LEFT JOIN place_profiles pp ON pp.place_id = p.id
    LEFT JOIN place_wanted   pw ON pw.place_id = p.id
    LEFT JOIN place_felt     pf ON pf.place_id = p.id
    ORDER BY pp.total_visits DESC NULLS LAST
  `);

  // Compute emotion match score in JS — how much overlap between wanted and felt
  const result = rows.map((r) => {
    const emotionScores = parseJsonColumn<Record<string, number>>(r.emotion_scores, {});
    const wanted = (r.wanted_emotions as string[]) || [];
    const felt   = (r.felt_emotions   as string[]) || [];
    const tags   = (r.emotion_tags     as string[]) || [];

    // Dominant emotion: highest scored in emotion_scores, fallback to tags
    const topEmotion = Object.entries(emotionScores).sort(([, a], [, b]) => b - a)[0]?.[0]
      ?? felt[0] ?? tags[0] ?? 'wonder';

    // Match score: proportion of wanted emotions that were actually felt (or score > 0.6)
    let matchScore = 0;
    if (wanted.length > 0) {
      const matched = wanted.filter(
        (w) => felt.includes(w) || (emotionScores[w] ?? 0) > 0.6
      ).length;
      matchScore = Math.round((matched / wanted.length) * 100);
    }

    // Build emotion comparison object for the popup bars
    const allEmotions = Array.from(new Set([...wanted, ...felt, ...Object.keys(emotionScores)]));
    const emotionComparison = allEmotions.map((e) => ({
      emotion: e,
      wanted_pct: wanted.includes(e) ? 100 : 0,
      felt_pct: Math.round((emotionScores[e] ?? (felt.includes(e) ? 0.65 : 0)) * 100),
    }));

    return {
      ...r,
      emotion_scores: emotionScores,
      top_emotion: topEmotion,
      match_score: matchScore,
      emotion_comparison: emotionComparison,
    };
  });

  res.json(result);
}));

// GET /api/analytics/place-emotions — per-place emotion_scores for dropdown filter
router.get('/place-emotions', asyncHandler(async (_req: Request, res: Response) => {
  const rows = await query<{ id: string; name: string; state: string; emotion_scores: Record<string, number> }>(
    `SELECT p.id, p.name, p.state, pp.emotion_scores
     FROM places p
     JOIN place_profiles pp ON pp.place_id = p.id
     WHERE pp.emotion_scores IS NOT NULL
     ORDER BY pp.total_visits DESC NULLS LAST`
  );
  res.json(rows);
}));

export default router;
