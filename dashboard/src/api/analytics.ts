import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

export interface Overview {
  total_trips: number;
  completed_trips: number;
  active_families: number;
  total_officers: number;
  avg_rating: number;
  eco_compliance_rate: number;
  trips_by_state: Array<{ state: string; count: number }>;
  emotions_distribution: Record<string, number>;
  top_places: Array<{ name: string; visits: number; state: string }>;
  monthly_trips: Array<{ month: string; count: number }>;
}

export interface OfficerAnalytics {
  id: string;
  name: string;
  state: string;
  languages: string[];
  rating: number;
  trips_done: number;
  available: boolean;
  trip_count: string;
  avg_feedback_rating: string;
}

export interface PlaceAnalytics {
  id: string;
  name: string;
  state: string;
  category: string;
  emotions: string[];
  crowd_now: number;
  avg_rating: number;
  total_visits: number;
  festival_active?: string;
  stop_count: string;
}

export interface TripFeed {
  id: string;
  state: string;
  title: string;
  status: string;
  eco_compliant: boolean;
  created_at: string;
  officer_name: string;
  officer_rating: number;
  group_type: string;
  group_size: number;
  home_state: string;
  feedback_rating: number;
  emotions_felt: string[];
}

export interface PlaceEmotion {
  id: string;
  name: string;
  state: string;
  emotion_scores: Record<string, number>;
}

export const analyticsApi = {
  overview: () => api.get<Overview>('/analytics/overview'),
  officers: () => api.get<OfficerAnalytics[]>('/analytics/officers'),
  places: () => api.get<PlaceAnalytics[]>('/analytics/places'),
  trips: () => api.get<TripFeed[]>('/analytics/trips'),
  placeEmotions: () => api.get<PlaceEmotion[]>('/analytics/place-emotions'),
};
