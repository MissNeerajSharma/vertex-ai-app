import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { placesApi, Place } from '../api/client';

const EMOTION_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  wonder:    { bg: 'bg-purple-50',  text: 'text-purple-700', dot: 'bg-purple-400' },
  joy:       { bg: 'bg-yellow-50',  text: 'text-yellow-700', dot: 'bg-yellow-400' },
  calm:      { bg: 'bg-blue-50',    text: 'text-blue-700',   dot: 'bg-blue-400' },
  festive:   { bg: 'bg-orange-50',  text: 'text-orange-700', dot: 'bg-orange-400' },
  reverence: { bg: 'bg-indigo-50',  text: 'text-indigo-700', dot: 'bg-indigo-400' },
  awe:       { bg: 'bg-pink-50',    text: 'text-pink-700',   dot: 'bg-pink-400' },
  stillness: { bg: 'bg-teal-50',    text: 'text-teal-700',   dot: 'bg-teal-400' },
};

const GROUP_ICONS: Record<string, string> = {
  family: '👨‍👩‍👧‍👦',
  couple: '💑',
  solo: '🧳',
  bus: '🚌',
};

const CATEGORY_GRADIENTS: Record<string, string> = {
  fort:    'from-amber-800 to-stone-700',
  temple:  'from-orange-700 to-red-800',
  nature:  'from-green-700 to-teal-800',
  heritage:'from-slate-700 to-stone-800',
  ritual:  'from-yellow-700 to-orange-800',
  art:     'from-purple-700 to-indigo-800',
  palace:  'from-blue-800 to-indigo-900',
};

const STATES = ['All', 'Rajasthan', 'Kerala', 'Uttar Pradesh', 'Tamil Nadu', 'Karnataka', 'West Bengal', 'Gujarat', 'Odisha'];
const EMOTIONS_FILTER = ['All', 'wonder', 'joy', 'calm', 'festive', 'reverence', 'awe'];

function CrowdMeter({ value }: { value: number }) {
  const level = value < 40 ? 'Low' : value < 70 ? 'Moderate' : 'High';
  const color = value < 40 ? 'bg-green-400' : value < 70 ? 'bg-yellow-400' : 'bg-red-400';
  const textColor = value < 40 ? 'text-green-600' : value < 70 ? 'text-yellow-600' : 'text-red-600';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-stone-200 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${value}%` }} />
      </div>
      <span className={`text-xs font-medium ${textColor}`}>{level}</span>
    </div>
  );
}

function DiscoveryCard({ place, onStartJourney }: { place: Place; onStartJourney: (place: Place) => void }) {
  const [flipped, setFlipped] = useState(false);
  const gradient = CATEGORY_GRADIENTS[place.category] || 'from-stone-700 to-stone-800';
  const topEmotion = place.emotions?.[0];
  const emotionStyle = topEmotion ? EMOTION_COLORS[topEmotion] : null;

  // Parse emotion_scores to find strongest emotion
  const emotionScores = place.emotion_scores as Record<string, number> | undefined;
  const topEmotionEntry = emotionScores
    ? Object.entries(emotionScores).sort(([, a], [, b]) => b - a)[0]
    : null;
  const strongestEmotion = topEmotionEntry?.[0];
  const strongestScore = topEmotionEntry?.[1];

  return (
    <div
      className="cursor-pointer group"
      style={{ perspective: '1000px' }}
      onClick={() => setFlipped((f) => !f)}
    >
      <div
        className="relative transition-transform duration-500"
        style={{
          transformStyle: 'preserve-3d',
          transform: flipped ? 'rotateY(180deg)' : 'rotateY(0)',
          height: '340px',
        }}
      >
        {/* FRONT */}
        <div
          className={`absolute inset-0 bg-gradient-to-br ${gradient} rounded-3xl overflow-hidden shadow-lg`}
          style={{ backfaceVisibility: 'hidden' }}
        >
          {/* Category badge */}
          <div className="absolute top-4 left-4">
            <span className="text-xs bg-white/20 backdrop-blur-sm text-white px-3 py-1 rounded-full capitalize">
              {place.category}
            </span>
          </div>

          {/* Eco badge */}
          {place.eco_zone && (
            <div className="absolute top-4 right-4">
              <span className="text-xs bg-green-500/80 text-white px-2 py-1 rounded-full">🌿 Eco zone</span>
            </div>
          )}

          {/* Bottom content */}
          <div className="absolute bottom-0 left-0 right-0 p-5 bg-gradient-to-t from-black/60 via-black/20 to-transparent">
            <p className="text-white/70 text-xs mb-1 capitalize">{place.state}</p>
            <h3 className="text-white font-bold text-lg leading-tight mb-2">{place.name}</h3>

            {/* Emotions row */}
            <div className="flex gap-1.5 mb-3 flex-wrap">
              {place.emotions?.slice(0, 3).map((e) => {
                const style = EMOTION_COLORS[e];
                return style ? (
                  <span key={e} className="flex items-center gap-1 text-xs bg-white/20 backdrop-blur-sm text-white px-2 py-0.5 rounded-full">
                    <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                    {e}
                  </span>
                ) : null;
              })}
            </div>

            {/* Group types */}
            <div className="flex gap-2">
              {place.group_types?.map((g) => (
                <span key={g} title={g} className="text-base">{GROUP_ICONS[g] || '👤'}</span>
              ))}
            </div>

            <p className="text-white/50 text-xs mt-2">Tap to explore →</p>
          </div>
        </div>

        {/* BACK */}
        <div
          className="absolute inset-0 bg-white rounded-3xl overflow-hidden shadow-lg flex flex-col"
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
        >
          <div className={`bg-gradient-to-br ${gradient} h-3 flex-shrink-0`} />

          <div className="flex-1 p-5 overflow-y-auto">
            <h3 className="font-bold text-stone-800 text-base mb-1">{place.name}</h3>
            <p className="text-stone-500 text-xs mb-3 capitalize">{place.state} · {place.category}</p>

            {/* What you will feel */}
            {strongestEmotion && (
              <div className={`${emotionStyle?.bg || 'bg-stone-50'} rounded-xl p-3 mb-3`}>
                <p className={`text-xs font-semibold ${emotionStyle?.text || 'text-stone-600'} mb-1`}>What you will feel</p>
                <p className={`text-sm font-medium ${emotionStyle?.text || 'text-stone-700'} capitalize`}>
                  {strongestEmotion}
                  {strongestScore && <span className="text-xs font-normal ml-1 opacity-70">({Math.round(strongestScore * 100)}% confidence)</span>}
                </p>
              </div>
            )}

            {/* Description */}
            <p className="text-stone-600 text-xs leading-relaxed mb-3">{place.description}</p>

            {/* Unique fact */}
            {place.unique_fact && (
              <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 mb-3">
                <p className="text-xs font-semibold text-amber-700 mb-1">💡 Did you know</p>
                <p className="text-xs text-amber-800 leading-relaxed">{place.unique_fact}</p>
              </div>
            )}

            {/* Live intel row */}
            <div className="grid grid-cols-2 gap-3 mb-3">
              {place.avg_rating !== undefined && (
                <div className="bg-stone-50 rounded-xl p-2 text-center">
                  <p className="text-base font-bold text-stone-800">⭐ {Number(place.avg_rating).toFixed(1)}</p>
                  <p className="text-xs text-stone-500">Citizen rating</p>
                </div>
              )}
              {place.crowd_now !== undefined && (
                <div className="bg-stone-50 rounded-xl p-2">
                  <p className="text-xs text-stone-500 mb-1">Live crowd</p>
                  <CrowdMeter value={place.crowd_now} />
                </div>
              )}
            </div>

            {/* Best times */}
            {place.best_times?.length > 0 && (
              <p className="text-xs text-stone-500 mb-1">
                🕐 Best: {place.best_times.join(' · ')}
              </p>
            )}

            {place.asi_protected && (
              <p className="text-xs text-blue-600">🏛️ ASI Protected Monument</p>
            )}
          </div>

          <div className="p-4 border-t border-stone-100 flex-shrink-0">
            <button
              onClick={(e) => { e.stopPropagation(); onStartJourney(place); }}
              className="btn-saffron w-full text-sm py-2.5"
            >
              Start Journey Here →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Discover() {
  const navigate = useNavigate();
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [stateFilter, setStateFilter] = useState('All');
  const [emotionFilter, setEmotionFilter] = useState('All');

  useEffect(() => {
    const params: Record<string, string> = {};
    if (stateFilter !== 'All') params.state = stateFilter;
    if (emotionFilter !== 'All') params.emotion = emotionFilter;

    setLoading(true);
    placesApi.list(params).then(({ data }) => {
      setPlaces(data);
      setLoading(false);
    });
  }, [stateFilter, emotionFilter]);

  const handleStartJourney = (place: Place) => {
    navigate('/onboarding', { state: { suggestedState: place.state } });
  };

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Header */}
      <header className="bg-white border-b border-stone-100 sticky top-0 z-10 px-4 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="text-stone-400 hover:text-stone-700 p-1">←</button>
            <div>
              <h1 className="font-bold text-stone-800">Discover India</h1>
              <p className="text-xs text-stone-500">Tap any card to explore · Tap again to flip back</p>
            </div>
          </div>
          <span className="text-xs text-stone-400">{places.length} places</span>
        </div>

        {/* Filters */}
        <div className="max-w-6xl mx-auto space-y-2">
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {STATES.map((s) => (
              <button
                key={s}
                onClick={() => setStateFilter(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all flex-shrink-0
                  ${stateFilter === s
                    ? 'bg-saffron-600 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {EMOTIONS_FILTER.map((e) => (
              <button
                key={e}
                onClick={() => setEmotionFilter(e)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 capitalize
                  ${emotionFilter === e
                    ? 'bg-stone-800 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Grid */}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-[340px] bg-stone-200 rounded-3xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {places.map((place) => (
              <DiscoveryCard
                key={place.id}
                place={place}
                onStartJourney={handleStartJourney}
              />
            ))}
          </div>
        )}

        {!loading && places.length === 0 && (
          <div className="text-center py-20">
            <p className="text-stone-500">No places found for these filters.</p>
            <button onClick={() => { setStateFilter('All'); setEmotionFilter('All'); }}
              className="mt-3 text-saffron-600 text-sm underline">
              Clear filters
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
