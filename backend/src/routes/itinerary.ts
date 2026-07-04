import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { queryOne, query, parseJsonColumn } from '../db/client';
import { matchPlaces, matchOfficer } from '../services/matchingService';
import { generateItinerary } from '../services/llmService';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// POST /api/itinerary/generate
router.post('/generate', asyncHandler(async (req: Request, res: Response) => {
  const { session_id } = req.body as { session_id: string };

  if (!session_id) {
    res.status(400).json({ error: 'session_id required' });
    return;
  }

  const profile = await queryOne<Record<string, unknown>>(
    `SELECT * FROM citizen_profiles WHERE session_id = ?`,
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

  // Save trip — id generated client-side since BigQuery has no INSERT...RETURNING
  const tripId = uuid();
  await query(
    `INSERT INTO trips (id, profile_id, officer_id, state, title, narrative, emotion_map, eco_compliant, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, true, 'planned')`,
    [
      tripId,
      profile.id,
      officer.id,
      destination || 'Rajasthan',
      `${groupType.charAt(0).toUpperCase() + groupType.slice(1)} Journey — ${destination || 'India'}`,
      narrative,
      emotions,
    ],
    [undefined, undefined, undefined, undefined, undefined, undefined, ['STRING']]
  );

  // Save stops
  for (let i = 0; i < places.length; i++) {
    const place = places[i];
    const day = Math.floor(i / 2) + 1;
    await query(
      `INSERT INTO trip_stops (trip_id, place_id, day, time_slot, order_idx)
       VALUES (?, ?, ?, ?, ?)`,
      [tripId, place.id, day, (place.best_times as string[])[0] ?? '9am-12pm', i + 1]
    );
  }

  // Update person map with trip learning data
  try {
    const personMap = await queryOne<{
      person_id: string;
      places_visited: unknown;
      emotion_history: unknown;
      destinations: string[];
      interests: string[];
      likes: string[];
      dislikes: string[];
      connection_type_history: unknown;
    }>(
      `SELECT person_id, places_visited, emotion_history, destinations, interests,
              likes, dislikes, connection_type_history
       FROM person_maps WHERE last_session_id = ?`,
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
      const mergedPlacesVisited = [
        ...parseJsonColumn<Array<Record<string, unknown>>>(personMap.places_visited, []),
        ...newPlaces,
      ];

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
      const mergedEmotionHistory = {
        ...parseJsonColumn<Record<string, number>>(personMap.emotion_history, {}),
        ...normEmotions,
      };

      const destinationValue = destination || 'India';
      const mergedDestinations = [
        ...(personMap.destinations || []).filter((d) => d !== destinationValue),
        destinationValue,
      ];

      const mergedInterests = Array.from(new Set([
        ...(personMap.interests || []),
        ...((profile.interests as string[]) || []),
      ]));

      // Likes/dislikes accumulate across sessions the same way interests do — dedup, no decay
      const mergedLikes = Array.from(new Set([
        ...(personMap.likes || []),
        ...((profile.likes as string[]) || []),
      ]));
      const mergedDislikes = Array.from(new Set([
        ...(personMap.dislikes || []),
        ...((profile.dislikes as string[]) || []),
      ]));

      // Connection type accumulates as counts, same pattern as emotion_history
      const connectionUpdates: Record<string, number> = {
        ...parseJsonColumn<Record<string, number>>(personMap.connection_type_history, {}),
      };
      for (const c of (profile.connection_type as string[]) || []) {
        connectionUpdates[c] = (connectionUpdates[c] || 0) + 1;
      }

      await query(
        `UPDATE person_maps SET
           places_visited = PARSE_JSON(?),
           emotion_history = PARSE_JSON(?),
           destinations = ?,
           interests = ?,
           likes = ?,
           dislikes = ?,
           connection_type_history = PARSE_JSON(?),
           group_type = COALESCE(?, group_type),
           avg_group_size = COALESCE(?, avg_group_size),
           last_trip_id = ?,
           updated_at = CURRENT_TIMESTAMP()
         WHERE person_id = ?`,
        [
          JSON.stringify(mergedPlacesVisited),
          JSON.stringify(mergedEmotionHistory),
          mergedDestinations,
          mergedInterests,
          mergedLikes,
          mergedDislikes,
          JSON.stringify(connectionUpdates),
          (profile.group_type as string) || null,
          (profile.group_size as number) || null,
          tripId,
          personMap.person_id,
        ],
        // group_type/avg_group_size can be null — BigQuery needs an explicit type then
        [undefined, undefined, ['STRING'], ['STRING'], ['STRING'], ['STRING'], undefined, 'STRING', 'INT64', undefined, undefined]
      );
    }
  } catch (e) {
    console.error('Person map update failed:', e);
  }

  res.json({
    trip_id: tripId,
    narrative,
    places,
    officer,
    profile,
  });
}));

// GET /api/itinerary/:trip_id
router.get('/:trip_id', asyncHandler(async (req: Request, res: Response) => {
  const { trip_id } = req.params;

  const trip = await queryOne(
    `SELECT t.*, o.name as officer_name, o.phone as officer_phone, o.languages as officer_languages, o.rating as officer_rating
     FROM trips t
     LEFT JOIN officers o ON o.id = t.officer_id
     WHERE t.id = ?`,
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
     WHERE ts.trip_id = ?
     ORDER BY ts.order_idx`,
    [trip_id]
  );

  res.json({ ...trip, stops });
}));

export default router;
