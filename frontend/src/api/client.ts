import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

export interface PersonMap {
  person_id: string;
  session_count: number;
  places_visited: Array<{ id: string; name: string; state: string; emotions: string[]; visited_at: string }>;
  emotion_history: Record<string, number>;
  destinations: string[];
  interests: string[];
  group_type: string | null;
  avg_group_size: number | null;
  last_trip_id: string | null;
}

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
  cultural_note?: string;
  note_source?: 'cached' | 'generated' | 'fallback';
}

export interface ChatStartResponse {
  session_id: string;
  message: { role: string; content: string; ts: string };
  is_returning: boolean;
  person_history: PersonMap | null;
  emotion_catalog: EmotionCatalogEntry[];
}

export interface ChatMessageResponse {
  message: { role: string; content: string; ts: string };
  phase: string;
  profile_ready: boolean;
  profile: Record<string, unknown> | null;
}

export interface ItineraryResponse {
  trip_id: string;
  narrative: string;
  places: Place[];
  officer: Officer;
  profile: Record<string, unknown>;
}

export interface Place {
  id: string;
  name: string;
  state: string;
  lat: number;
  lng: number;
  category: string;
  description: string;
  unique_fact: string;
  emotions: string[];
  best_times: string[];
  group_types: string[];
  accessibility: boolean;
  eco_zone: boolean;
  asi_protected?: boolean;
  crowd_now?: number;
  emotion_scores?: Record<string, number>;
  avg_rating?: number;
}

export interface Officer {
  id: string;
  name: string;
  state: string;
  languages: string[];
  specialties: string[];
  rating: number;
  phone?: string;
  available: boolean;
}

export const chatApi = {
  start: (person_id?: string, initial_emotion?: string | null, initial_state?: string | null) =>
    api.post<ChatStartResponse>('/chat/start', { person_id, initial_emotion, initial_state }),
  message: (session_id: string, message: string) =>
    api.post<ChatMessageResponse>('/chat/message', { session_id, message }),
};

export const personApi = {
  get: (person_id: string) => api.get<PersonMap>(`/person/${person_id}`),
  suggestions: (person_id: string) => api.get<Place[]>(`/person/${person_id}/suggestions`),
};

export const itineraryApi = {
  generate: (session_id: string) =>
    api.post<ItineraryResponse>('/itinerary/generate', { session_id }),
  get: (trip_id: string) => api.get(`/itinerary/${trip_id}`),
};

export const placesApi = {
  list: (params?: Record<string, string>) => api.get<Place[]>('/places', { params }),
};

export default api;
