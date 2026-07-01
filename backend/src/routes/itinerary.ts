import { Router, Request, Response } from 'express';
import { queryOne, query } from '../db/client';
import { matchPlaces, matchOfficer } from '../services/matchingService';
import { generateItinerary } from '../services/llmService';

const router = Router();

// POST /api/itinerary/generate
router.post('/generate', async (req: Request, res: Response) => {
  const { session_id } = req.body as { session_id: string };

  if (!session_id) {
    res.status(400).json({ error: 'session_id required' });
    return;
  }

  const profile = await queryOne<Record<string, unknown>>(
    `SELECT * FROM citizen_profiles WHERE session_id = $1`,
    [session_id]
  );

  if (!profile) {
    res.status(404).json({ error: 'Profile not found. Complete onboarding first.' });
    return;
  }

  const destination = profile.destination as string | null;
  const emotions = (profile.emotions_wanted as string[]) ?? [];
  const groupType = (profile.group_type as string) ?? 'family';
  const accessibility = (profile.accessibility as boolean) ?? false;
  const languages = (profile.languages as string[]) ?? ['Hindi'];

  // Match places and officer in parallel
  const [places, officer] = await Promise.all([
    matchPlaces(destination, emotions, groupType, accessibility, 6),
    matchOfficer(destination || 'Rajasthan', languages, accessibility),
  ]);

  if (!officer) {
    res.status(500).json({ error: 'No officers available for this destination' });
    return;
  }

  // Generate narrative with LLM
  const narrative = await generateItinerary(
    profile as Record<string, unknown>,
    places as unknown as Array<Record<string, unknown>>,
    officer as unknown as Record<string, unknown>
  );

  // Save trip
  const trip = await queryOne<{ id: string }>(
    `INSERT INTO trips (profile_id, officer_id, state, title, narrative, emotion_map, eco_compliant, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'planned')
     RETURNING id`,
    [
      profile.id,
      officer.id,
      destination || 'Rajasthan',
      `${groupType.charAt(0).toUpperCase() + groupType.slice(1)} Journey — ${destination || 'India'}`,
      narrative,
      emotions,
      true,
    ]
  );

  // Save stops
  for (let i = 0; i < places.length; i++) {
    const place = places[i];
    const day = Math.floor(i / 2) + 1;
    await query(
      `INSERT INTO trip_stops (trip_id, place_id, day, time_slot, order_idx)
       VALUES ($1, $2, $3, $4, $5)`,
      [trip!.id, place.id, day, (place.best_times as string[])[0] ?? '9am-12pm', i + 1]
    );
  }

  // Update person map with trip learning data
  try {
    const personMap = await queryOne<{ person_id: string }>(
      `SELECT person_id FROM person_maps WHERE last_session_id = $1`,
      [session_id]
    );

    if (personMap?.person_id) {
      const newPlaces = places.map((p) => ({
        id: p.id,
        name: p.name,
        state: p.state,
        emotions: p.emotions || [],
        visited_at: new Date().toISOString(),
      }));

      // Merge emotion scores: average existing + new place emotions
      const emotionUpdates: Record<string, number> = {};
      for (const p of places) {
        for (const e of (p.emotions as string[]) || []) {
          emotionUpdates[e] = (emotionUpdates[e] || 0) + 1;
        }
      }
      // Normalise to 0-1
      const maxCount = Math.max(...Object.values(emotionUpdates), 1);
      const normEmotions: Record<string, number> = {};
      for (const [e, c] of Object.entries(emotionUpdates)) {
        normEmotions[e] = parseFloat((c / maxCount).toFixed(2));
      }

      await query(
        `UPDATE person_maps SET
           places_visited = places_visited || $1::jsonb,
           emotion_history = emotion_history || $2::jsonb,
           destinations = array_append(array_remove(destinations, $3::text), $3::text),
           interests = ARRAY(SELECT DISTINCT unnest(interests || $4::text[])),
           group_type = COALESCE($5, group_type),
           avg_group_size = COALESCE($6, avg_group_size),
           last_trip_id = $7,
           updated_at = NOW()
         WHERE person_id = $8`,
        [
          JSON.stringify(newPlaces),
          JSON.stringify(normEmotions),
          destination || 'India',
          (profile.interests as string[]) || [],
          (profile.group_type as string) || null,
          (profile.group_size as number) || null,
          trip!.id,
          personMap.person_id,
        ]
      );
    }
  } catch (e) {
    console.error('Person map update failed:', e);
  }

  res.json({
    trip_id: trip!.id,
    narrative,
    places,
    officer,
    profile,
  });
});

// GET /api/itinerary/:trip_id
router.get('/:trip_id', async (req: Request, res: Response) => {
  const { trip_id } = req.params;

  const trip = await queryOne(
    `SELECT t.*, o.name as officer_name, o.phone as officer_phone, o.languages as officer_languages, o.rating as officer_rating
     FROM trips t
     LEFT JOIN officers o ON o.id = t.officer_id
     WHERE t.id = $1`,
    [trip_id]
  );

  if (!trip) {
    res.status(404).json({ error: 'Trip not found' });
    return;
  }

  const stops = await query(
    `SELECT ts.*, p.name as place_name, p.lat, p.lng, p.description, p.emotions, p.image_url
     FROM trip_stops ts
     JOIN places p ON p.id = ts.place_id
     WHERE ts.trip_id = $1
     ORDER BY ts.order_idx`,
    [trip_id]
  );

  res.json({ ...trip, stops });
});

export default router;
