import React, { useEffect, useState } from 'react';
import { analyticsApi, OfficerAnalytics } from '../api/analytics';

export default function OfficersPage() {
  const [officers, setOfficers] = useState<OfficerAnalytics[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => { analyticsApi.officers().then(({ data }) => setOfficers(data)); }, []);

  const filtered = officers.filter(
    (o) => o.name.toLowerCase().includes(search.toLowerCase()) || o.state.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Verified Officers</h2>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or state..."
          className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500 w-64"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((o) => (
          <div key={o.id} className="stat-card hover:border-orange-500/30 transition-colors">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                {o.name[0]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-white text-sm truncate">{o.name}</p>
                  {o.available && <span className="w-2 h-2 bg-green-400 rounded-full flex-shrink-0" />}
                </div>
                <p className="text-xs text-slate-500">{o.state}</p>
              </div>
              <div className="text-right">
                <p className="text-orange-400 font-semibold">⭐ {Number(o.avg_feedback_rating || o.rating).toFixed(1)}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 mb-3">
              {o.languages?.map((l) => (
                <span key={l} className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">{l}</span>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800">
              <div>
                <p className="text-lg font-bold text-white">{o.trip_count || o.trips_done}</p>
                <p className="text-xs text-slate-500">Trips done</p>
              </div>
              <div>
                <p className="text-lg font-bold text-white">{Number(o.avg_feedback_rating || 0).toFixed(1) || '—'}</p>
                <p className="text-xs text-slate-500">Citizen rating</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
