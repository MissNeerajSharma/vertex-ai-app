import { Router, Request, Response } from 'express';
import { query } from '../db/client';
import { AnalyticsOverview } from '../types';

const router = Router();

// GET /api/analytics/overview
router.get('/overview', async (_req: Request, res: Response) => {
  const [tripsRow, officersRow, feedbackRow, statesRow, emotionsRow, topPlacesRow, monthlyRow] =
    await Promise.all([
      query<{ total: string; completed: string; eco: string; active_profiles: string }>(
        `SELECT
           COUNT(*) as total,
           COUNT(*) FILTER (WHERE status='completed') as completed,
           COUNT(*) FILTER (WHERE eco_compliant=true) as eco,
           (SELECT COUNT(*) FROM citizen_profiles) as active_profiles
         FROM trips`
      ),
      query<{ total: string; avg_rating: string }>(
        `SELECT COUNT(*) as total, AVG(rating)::decimal(3,2) as avg_rating FROM officers WHERE available=true`
      ),
      query<{ avg_overall: string; avg_officer: string }>(
        `SELECT AVG(overall_rating)::decimal(3,2) as avg_overall, AVG(officer_rating)::decimal(3,2) as avg_officer FROM feedback`
      ),
      query<{ state: string; count: string }>(
        `SELECT state, COUNT(*) as count FROM trips GROUP BY state ORDER BY count DESC LIMIT 10`
      ),
      query<{ emotion: string; cnt: string }>(
        `SELECT unnest(emotion_map) as emotion, COUNT(*) as cnt FROM trips GROUP BY emotion ORDER BY cnt DESC`
      ),
      query<{ name: string; visits: string; state: string }>(
        `SELECT p.name, pp.total_visits as visits, p.state FROM places p
         LEFT JOIN place_profiles pp ON pp.place_id = p.id
         ORDER BY pp.total_visits DESC NULLS LAST LIMIT 8`
      ),
      query<{ month: string; count: string }>(
        `SELECT TO_CHAR(created_at, 'Mon YY') as month, COUNT(*) as count
         FROM trips
         WHERE created_at > NOW() - INTERVAL '12 months'
         GROUP BY TO_CHAR(created_at, 'Mon YY'), DATE_TRUNC('month', created_at)
         ORDER BY DATE_TRUNC('month', created_at)`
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
});

// GET /api/analytics/officers
router.get('/officers', async (_req: Request, res: Response) => {
  const rows = await query(
    `SELECT
       o.*,
       COUNT(t.id) as trip_count,
       AVG(f.officer_rating)::decimal(3,2) as avg_feedback_rating,
       COUNT(f.id) as feedback_count
     FROM officers o
     LEFT JOIN trips t ON t.officer_id = o.id
     LEFT JOIN feedback f ON f.officer_id = o.id
     GROUP BY o.id
     ORDER BY avg_feedback_rating DESC NULLS LAST`
  );
  res.json(rows);
});

// GET /api/analytics/places
router.get('/places', async (_req: Request, res: Response) => {
  const rows = await query(
    `SELECT
       p.*,
       pp.crowd_now,
       pp.emotion_scores,
       pp.avg_rating,
       pp.total_visits,
       pp.festival_active,
       COUNT(ts.id) as stop_count
     FROM places p
     LEFT JOIN place_profiles pp ON pp.place_id = p.id
     LEFT JOIN trip_stops ts ON ts.place_id = p.id
     GROUP BY p.id, pp.id
     ORDER BY pp.total_visits DESC NULLS LAST`
  );
  res.json(rows);
});

// GET /api/analytics/trips — recent trips feed
router.get('/trips', async (_req: Request, res: Response) => {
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
});

// GET /api/analytics/heatmap — per-place emotion data for heatmap
router.get('/heatmap', async (_req: Request, res: Response) => {
  const rows = await query<Record<string, unknown>>(`
    WITH place_wanted AS (
      SELECT
        ts.place_id,
        ARRAY_AGG(DISTINCT w) FILTER (WHERE w IS NOT NULL) AS wanted_emotions,
        COUNT(DISTINCT ts.trip_id) AS trip_count
      FROM trip_stops ts
      JOIN trips t ON t.id = ts.trip_id
      JOIN citizen_profiles cp ON cp.id = t.profile_id
      CROSS JOIN LATERAL UNNEST(cp.emotions_wanted) AS w
      GROUP BY ts.place_id
    ),
    place_felt AS (
      SELECT
        ts.place_id,
        ARRAY_AGG(DISTINCT fe) FILTER (WHERE fe IS NOT NULL) AS felt_emotions,
        AVG(f.sentiment_score)::decimal(3,2)   AS avg_sentiment,
        AVG(f.overall_rating)::decimal(3,2)    AS avg_feedback_rating,
        COUNT(DISTINCT f.id)                   AS feedback_count
      FROM trip_stops ts
      JOIN trips t ON t.id = ts.trip_id
      LEFT JOIN feedback f ON f.trip_id = t.id
      CROSS JOIN LATERAL UNNEST(f.emotions_felt) AS fe
      GROUP BY ts.place_id
    )
    SELECT
      p.id,
      p.name,
      p.state,
      p.lat::float   AS lat,
      p.lng::float   AS lng,
      p.category,
      p.emotions     AS emotion_tags,
      p.eco_zone,
      pp.total_visits,
      pp.avg_rating,
      pp.emotion_scores,
      pp.crowd_now,
      COALESCE(pw.wanted_emotions, '{}')  AS wanted_emotions,
      COALESCE(pf.felt_emotions,   '{}')  AS felt_emotions,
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
    const emotionScores = (r.emotion_scores as Record<string, number>) || {};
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
      top_emotion: topEmotion,
      match_score: matchScore,
      emotion_comparison: emotionComparison,
    };
  });

  res.json(result);
});

// GET /api/analytics/place-emotions — per-place emotion_scores for dropdown filter
router.get('/place-emotions', async (_req: Request, res: Response) => {
  const rows = await query<{ id: string; name: string; state: string; emotion_scores: Record<string, number> }>(
    `SELECT p.id, p.name, p.state, pp.emotion_scores
     FROM places p
     JOIN place_profiles pp ON pp.place_id = p.id
     WHERE pp.emotion_scores IS NOT NULL
     ORDER BY pp.total_visits DESC NULLS LAST`
  );
  res.json(rows);
});

export default router;
