import { query } from '../db/client';

// The 4 feeling cards on the citizen Home page
export const VALID_EMOTIONS = ['wonder', 'joy', 'calm', 'festive'];

export interface EmotionCatalogEntry {
  place_id: string;
  place_name: string;
  state: string;
  category: string;
  description: string;
  unique_fact: string;
  image_url: string | null;
  avg_rating: number;
  total_visits: number;
  crowd_now: number;
  emotion_fit: number;
  rank_in_emotion: number;
}

// Fast, LLM-free — reads the auto-computed emotion_catalog view (see db/schema.bigquery.sql),
// which ranks places per feeling from places.emotions / place_profiles.emotion_scores.
export async function fetchEmotionCatalog(emotion: string, limit = 8): Promise<EmotionCatalogEntry[]> {
  return query<EmotionCatalogEntry>(
    `SELECT place_id, place_name, state, category, description, unique_fact, image_url,
            avg_rating, total_visits, crowd_now, emotion_fit, rank_in_emotion
     FROM emotion_catalog
     WHERE emotion = ?
     ORDER BY rank_in_emotion
     LIMIT ?`,
    [emotion, limit]
  );
}
