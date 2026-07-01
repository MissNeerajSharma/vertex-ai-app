import React, { useEffect, useState } from 'react';
import { analyticsApi, PlaceAnalytics } from '../api/analytics';

const CATEGORY_ICON: Record<string, string> = {
  fort: '🏰', temple: '🛕', nature: '🌿', heritage: '🏛️', ritual: '🪔', art: '🎭', palace: '👑',
};

export default function PlacesPage() {
  const [places, setPlaces] = useState<PlaceAnalytics[]>([]);
  const [filter, setFilter] = useState('');

  useEffect(() => { analyticsApi.places().then(({ data }) => setPlaces(data)); }, []);

  const filtered = places.filter(
    (p) => p.name.toLowerCase().includes(filter.toLowerCase()) || p.state.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Place Intelligence</h2>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Search places..."
          className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500 w-64"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((p) => (
          <div key={p.id} className="stat-card hover:border-orange-500/30 transition-colors">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{CATEGORY_ICON[p.category] || '📍'}</span>
                <div>
                  <p className="font-semibold text-white text-sm">{p.name}</p>
                  <p className="text-xs text-slate-500">{p.state}</p>
                </div>
              </div>
              <div className="text-right">
                {p.festival_active && (
                  <span className="text-xs bg-orange-900/50 text-orange-400 px-2 py-0.5 rounded-full">
                    🎊 {p.festival_active}
                  </span>
                )}
              </div>
            </div>

            {/* Crowd meter */}
            <div className="mb-3">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-500">Live crowd</span>
                <span className={
                  !p.crowd_now ? 'text-slate-500' :
                  p.crowd_now < 40 ? 'text-green-400' :
                  p.crowd_now < 70 ? 'text-yellow-400' : 'text-red-400'
                }>
                  {!p.crowd_now ? '—' : p.crowd_now < 40 ? 'Low' : p.crowd_now < 70 ? 'Moderate' : 'High'}
                </span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full">
                <div
                  className={`h-full rounded-full transition-all ${!p.crowd_now ? 'bg-slate-700' : p.crowd_now < 40 ? 'bg-green-500' : p.crowd_now < 70 ? 'bg-yellow-500' : 'bg-red-500'}`}
                  style={{ width: `${p.crowd_now || 0}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1 mb-3">
              {p.emotions?.map((e) => (
                <span key={e} className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">{e}</span>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-800">
              <div>
                <p className="text-base font-bold text-white">{Number(p.avg_rating || 0).toFixed(1)}</p>
                <p className="text-xs text-slate-500">Rating</p>
              </div>
              <div>
                <p className="text-base font-bold text-white">{(p.total_visits || 0).toLocaleString()}</p>
                <p className="text-xs text-slate-500">Visits</p>
              </div>
              <div>
                <p className="text-base font-bold text-white">{p.stop_count || 0}</p>
                <p className="text-xs text-slate-500">In itineraries</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
