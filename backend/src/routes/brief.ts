import { Router, Request, Response } from 'express';
import { query } from '../db/client';
import { generateGovtBrief } from '../services/llmService';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// POST /api/brief/generate — LLM writes plain-language govt report
router.post('/generate', asyncHandler(async (_req: Request, res: Response) => {
  const [overview, topOfficer, topPlace, ecoStats] = await Promise.all([
    query<Record<string, unknown>>(
      `SELECT
         COUNT(*) as total_trips,
         COUNTIF(status='completed') as completed_trips,
         COUNTIF(eco_compliant=true) as eco_trips,
         ROUND(COUNTIF(eco_compliant=true) * 100.0 / NULLIF(COUNT(*), 0), 1) as eco_rate,
         (SELECT COUNT(*) FROM citizen_profiles) as total_citizens,
         (SELECT COUNT(*) FROM officers WHERE available=true) as active_officers
       FROM trips`
    ),
    query<{ name: string; state: string; rating: number; trips_done: number }>(
      `SELECT o.name, o.state, o.rating, o.trips_done FROM officers o ORDER BY rating DESC LIMIT 1`
    ),
    query<{ name: string; state: string; total_visits: number; avg_rating: number }>(
      `SELECT p.name, p.state, pp.total_visits, pp.avg_rating
       FROM places p LEFT JOIN place_profiles pp ON pp.place_id = p.id
       ORDER BY pp.total_visits DESC NULLS LAST LIMIT 1`
    ),
    query<{ state: string; count: string }>(
      `SELECT state, COUNT(*) as count FROM trips GROUP BY state ORDER BY count DESC LIMIT 5`
    ),
  ]);

  const stats = {
    period: `Week ending ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    total_trips: overview[0]?.total_trips ?? 0,
    completed_trips: overview[0]?.completed_trips ?? 0,
    total_citizens_registered: overview[0]?.total_citizens ?? 0,
    active_officers: overview[0]?.active_officers ?? 0,
    eco_compliance_rate: `${overview[0]?.eco_rate ?? 0}%`,
    top_performing_officer: topOfficer[0]
      ? `${topOfficer[0].name} (${topOfficer[0].state}) — rated ${topOfficer[0].rating}/5 across ${topOfficer[0].trips_done} trips`
      : 'data unavailable',
    most_visited_place: topPlace[0]
      ? `${topPlace[0].name}, ${topPlace[0].state} — ${topPlace[0].total_visits ?? 0} total visits, rated ${Number(topPlace[0].avg_rating ?? 0).toFixed(1)}/5`
      : 'data unavailable',
    top_states_by_trips: ecoStats.map((r) => `${r.state} (${r.count} trips)`).join(', '),
  };

  const brief = await generateGovtBrief(stats as Record<string, unknown>);

  res.json({
    brief,
    generated_at: new Date().toISOString(),
    stats,
  });
}));

export default router;
