import { create } from 'zustand';
import { Place, Officer, PersonMap, EmotionCatalogEntry } from '../api/client';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  ts: string;
}

// Persistent person_id — survives page reloads
function getOrCreatePersonId(): string {
  let id = localStorage.getItem('sarthi_person_id');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('sarthi_person_id', id);
  }
  return id;
}

interface ProfileStore {
  personId: string;
  personHistory: PersonMap | null;
  sessionId: string | null;
  messages: Message[];
  phase: 'idle' | 'onboarding' | 'profiled' | 'itinerary';
  profile: Record<string, unknown> | null;
  tripId: string | null;
  narrative: string | null;
  places: Place[];
  officer: Officer | null;
  isTyping: boolean;
  isReturning: boolean;
  initialEmotion: string | null;
  initialState: string | null;
  emotionCatalog: EmotionCatalogEntry[];

  setSession: (id: string) => void;
  setPersonHistory: (h: PersonMap | null, isReturning: boolean) => void;
  setInitialContext: (emotion: string | null, state: string | null) => void;
  setEmotionCatalog: (catalog: EmotionCatalogEntry[]) => void;
  addMessage: (msg: Message) => void;
  setPhase: (phase: ProfileStore['phase']) => void;
  setProfile: (p: Record<string, unknown>) => void;
  setItinerary: (tripId: string, narrative: string, places: Place[], officer: Officer) => void;
  setTyping: (v: boolean) => void;
  reset: () => void;
}

export const useProfileStore = create<ProfileStore>((set) => ({
  personId: getOrCreatePersonId(),
  personHistory: null,
  sessionId: null,
  messages: [],
  phase: 'idle',
  profile: null,
  tripId: null,
  narrative: null,
  places: [],
  officer: null,
  isTyping: false,
  isReturning: false,
  initialEmotion: null,
  initialState: null,
  emotionCatalog: [],

  setSession: (id) => set({ sessionId: id }),
  setPersonHistory: (h, isReturning) => set({ personHistory: h, isReturning }),
  setInitialContext: (emotion, state) => set({ initialEmotion: emotion, initialState: state }),
  setEmotionCatalog: (catalog) => set({ emotionCatalog: catalog }),
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  setPhase: (phase) => set({ phase }),
  setProfile: (p) => set({ profile: p }),
  setItinerary: (tripId, narrative, places, officer) =>
    set({ tripId, narrative, places, officer, phase: 'itinerary' }),
  setTyping: (v) => set({ isTyping: v }),
  reset: () =>
    set({
      sessionId: null,
      messages: [],
      phase: 'idle',
      profile: null,
      tripId: null,
      narrative: null,
      places: [],
      officer: null,
      emotionCatalog: [],
    }),
}));
