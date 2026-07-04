import { query, parseJsonColumn } from '../db/client';
import { Place, Officer } from '../types';

interface RankedPlace extends Place {
  emotion_match_score: number;
}

// Score a place against wanted emotions using place_profiles.emotion_scores
function computeEmotionScore(
  emotionScores: Record<string, number> | null,
  wantedEmotions: string[],
  placeEmotionTags: string[]
): number {
  if (!wantedEmotions.length) return 0.5;

  let score = 0;
  let hits = 0;

  for (const wanted of wantedEmotions) {
    // Check LLM-scored emotion_scores first (most accurate)
    if (emotionScores && emotionScores[wanted] !== undefined) {
      score += emotionScores[wanted];
      hits++;
    } else if (placeEmotionTags.includes(wanted)) {
      // Fallback: tag match worth 0.6
      score += 0.6;
      hits++;
    }
  }

  return hits > 0 ? score / hits : 0;
}

export async function matchPlaces(
  destination: string | null,
  emotions: string[],
  groupType: string,
  accessibility: boolean,
  limit = 6
): Promise<Place[]> {
  const params: unknown[] = [];
  const conditions: string[] = ['1=1'];

  if (destination) {
    params.push(destination);
    conditions.push(`CONTAINS_SUBSTR(p.state, ?)`);
  }

  if (groupType) {
    params.push(groupType);
    conditions.push(`EXISTS(SELECT 1 FROM UNNEST(p.group_types) AS gt WHERE gt = ?)`);
  }

  if (accessibility) {
    conditions.push(`p.accessibility = true`);
  }

  // Fetch more candidates than needed so we can re-rank by emotion fit
  params.push(limit * 3);

  const candidates = await query<Place & { emotion_scores: Record<string, number> | null }>(
    `SELECT
       p.*,
       pp.crowd_now,
       pp.emotion_scores,
       pp.avg_rating,
       pp.total_visits,
       pp.festival_active
     FROM places p
     LEFT JOIN place_profiles pp ON pp.place_id = p.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY pp.avg_rating DESC NULLS LAST
     LIMIT ?`,
    params
  );

  if (!candidates.length) {
    // Relax filters — destination only
    const fallback = await query<Place>(
      `SELECT p.*, pp.crowd_now, pp.emotion_scores, pp.avg_rating, pp.total_visits
       FROM places p LEFT JOIN place_profiles pp ON pp.place_id = p.id
       LIMIT ?`,
      [limit]
    );
    return fallback;
  }

  // Re-rank by emotional fit
  const ranked: RankedPlace[] = candidates.map((p) => ({
    ...p,
    emotion_match_score: computeEmotionScore(
      parseJsonColumn<Record<string, number>>(p.emotion_scores, {}),
      emotions,
      p.emotions || []
    ),
  }));

  ranked.sort((a, b) => {
    // Composite score: 60% emotion fit + 40% avg_rating (normalised 0-1)
    const ratingA = (a.avg_rating ?? 3) / 5;
    const ratingB = (b.avg_rating ?? 3) / 5;
    const scoreA = a.emotion_match_score * 0.6 + ratingA * 0.4;
    const scoreB = b.emotion_match_score * 0.6 + ratingB * 0.4;
    return scoreB - scoreA;
  });

  return ranked.slice(0, limit);
}

export async function matchOfficer(
  state: string,
  languages: string[],
  accessibility: boolean
): Promise<Officer | null> {
  // Try exact state + language match first
  const params: unknown[] = [state];
  let sql = `
    SELECT * FROM officers
    WHERE CONTAINS_SUBSTR(state, ?)
    AND available = true
    AND verified = true
  `;

  if (languages.length > 0) {
    params.push(languages);
    sql += ` AND EXISTS(SELECT 1 FROM UNNEST(languages) AS lang WHERE lang IN UNNEST(?))`;
  }

  sql += ` ORDER BY rating DESC LIMIT 1`;

  const rows = await query<Officer>(sql, params);
  if (rows.length) return rows[0];

  // Fallback: any available officer for that state
  const fallback = await query<Officer>(
    `SELECT * FROM officers WHERE CONTAINS_SUBSTR(state, ?) AND available = true ORDER BY rating DESC LIMIT 1`,
    [state]
  );

  if (fallback.length) return fallback[0];

  // Last resort: any available officer
  const any = await query<Officer>(
    `SELECT * FROM officers WHERE available = true ORDER BY rating DESC LIMIT 1`
  );
  return any[0] ?? null;
}
