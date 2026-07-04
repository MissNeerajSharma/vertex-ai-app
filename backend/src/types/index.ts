export interface Place {
  id: string;
  name: string;
  state: string;
  district?: string;
  lat: number;
  lng: number;
  category: string;
  description?: string;
  unique_fact?: string;
  emotions: string[];
  best_months: string[];
  best_times: string[];
  group_types: string[];
  accessibility: boolean;
  eco_zone: boolean;
  asi_protected: boolean;
  image_url?: string;
  // joined from place_profiles
  crowd_now?: number;
  emotion_scores?: Record<string, number>;
  avg_rating?: number;
  total_visits?: number;
  festival_active?: string;
}

export interface Officer {
  id: string;
  name: string;
  state: string;
  languages: string[];
  specialties: string[];
  rating: number;
  trips_done: number;
  phone?: string;
  available: boolean;
  photo_url?: string;
  verified: boolean;
}

export interface CitizenProfile {
  id?: string;
  session_id: string;
  group_type?: string;
  group_size?: number;
  ages?: number[];
  home_state?: string;
  languages?: string[];
  interests?: string[];
  emotions_wanted?: string[];
  likes?: string[];
  dislikes?: string[];
  connection_type?: string[];
  budget?: string;
  travel_days?: number;
  accessibility?: boolean;
  destination?: string;
  raw_profile?: Record<string, unknown>;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  ts?: string;
}

export interface Trip {
  id: string;
  profile_id: string;
  officer_id: string;
  state: string;
  title?: string;
  narrative?: string;
  emotion_map: string[];
  eco_compliant: boolean;
  status: string;
  start_date?: string;
  end_date?: string;
  created_at: string;
  // joined
  officer_name?: string;
  stops?: TripStop[];
}

export interface TripStop {
  id: string;
  trip_id: string;
  place_id: string;
  day: number;
  time_slot?: string;
  duration_h?: number;
  note?: string;
  order_idx: number;
  place_name?: string;
  place_lat?: number;
  place_lng?: number;
}

export interface AnalyticsOverview {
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
