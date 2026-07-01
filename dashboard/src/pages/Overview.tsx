import React, { useEffect, useState } from 'react';
import { analyticsApi, Overview, TripFeed, PlaceEmotion } from '../api/analytics';
import EmotionRadar from '../components/Charts/EmotionRadar';
import StateBar from '../components/Charts/StateBar';
import MonthlyLine from '../components/Charts/MonthlyLine';

const STATUS_COLOR: Record<string, string> = {
  completed: 'bg-green-900/50 text-green-400',
  planned: 'bg-blue-900/50 text-blue-400',
  active: 'bg-yellow-900/50 text-yellow-400',
};

export default function OverviewPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [trips, setTrips] = useState<TripFeed[]>([]);
  const [placeEmotions, setPlaceEmotions] = useState<PlaceEmotion[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string>('overall');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      analyticsApi.overview(),
      analyticsApi.trips(),
      analyticsApi.placeEmotions().catch(() => ({ data: [] as PlaceEmotion[] })),
    ]).then(([ov, tr, pe]) => {
      setData(ov.data);
      setTrips(tr.data.slice(0, 10));
      setPlaceEmotions(pe.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!data) return null;

  const stats = [
    { label: 'Total Trips', value: data.total_trips.toLocaleString(), icon: '🗺️', sub: `${data.completed_trips} completed` },
    { label: 'Families Served', value: data.active_families.toLocaleString(), icon: '👨‍👩‍👧‍👦', sub: 'active profiles' },
    { label: 'Active Officers', value: data.total_officers.toString(), icon: '👮', sub: 'verified & available' },
    { label: 'Eco Compliance', value: `${data.eco_compliance_rate}%`, icon: '🌿', sub: 'green certified trips' },
    { label: 'Avg Rating', value: data.avg_rating ? data.avg_rating.toFixed(1) : '—', icon: '⭐', sub: 'citizen feedback' },
  ];

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="stat-card">
            <div className="text-2xl mb-2">{s.icon}</div>
            <p className="text-2xl font-bold text-white">{s.value}</p>
            <p className="text-xs text-slate-500 mt-1">{s.label}</p>
            <p className="text-xs text-slate-600 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="stat-card">
          <p className="section-title">Trips by State</p>
          <StateBar data={data.trips_by_state} />
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between mb-3">
            <p className="section-title" style={{ marginBottom: 0 }}>Emotion Distribution</p>
            <select
              value={selectedPlaceId}
              onChange={(e) => setSelectedPlaceId(e.target.value)}
              className="text-xs bg-slate-800 border border-slate-700 text-slate-300 rounded-lg px-2 py-1.5 focus:outline-none focus:border-orange-500/50 cursor-pointer"
            >
              <option value="overall">All Places</option>
              {placeEmotions.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <EmotionRadar
            data={
              selectedPlaceId === 'overall'
                ? data.emotions_distribution
                : (() => {
                    const place = placeEmotions.find((p) => p.id === selectedPlaceId);
                    if (!place?.emotion_scores) return data.emotions_distribution;
                    return Object.fromEntries(
                      Object.entries(place.emotion_scores).map(([k, v]) => [k, Math.round(v * 100)])
                    );
                  })()
            }
          />
          {selectedPlaceId !== 'overall' && (() => {
            const place = placeEmotions.find((p) => p.id === selectedPlaceId);
            return place ? (
              <p className="text-xs text-slate-500 text-center mt-1">{place.name} · {place.state}</p>
            ) : null;
          })()}
        </div>
        <div className="stat-card">
          <p className="section-title">Monthly Trips</p>
          <MonthlyLine data={data.monthly_trips} />
        </div>
      </div>

      {/* Top places */}
      <div className="stat-card">
        <p className="section-title">Top Places by Visits</p>
        <div className="space-y-3">
          {data.top_places.map((p, i) => (
            <div key={p.name} className="flex items-center gap-3">
              <span className="text-slate-600 text-sm w-5">{i + 1}</span>
              <div className="flex-1">
                <div className="flex justify-between mb-1">
                  <span className="text-sm text-slate-200">{p.name}</span>
                  <span className="text-xs text-slate-500">{p.state} · {p.visits?.toLocaleString() ?? 0} visits</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full">
                  <div className="h-full bg-orange-500 rounded-full"
                    style={{ width: `${Math.min((p.visits / (data.top_places[0]?.visits || 1)) * 100, 100)}%` }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent trips feed */}
      <div className="stat-card">
        <p className="section-title">Recent Trip Activity</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-xs border-b border-slate-800">
                <th className="text-left pb-3 font-medium">Trip</th>
                <th className="text-left pb-3 font-medium">State</th>
                <th className="text-left pb-3 font-medium">Group</th>
                <th className="text-left pb-3 font-medium">Officer</th>
                <th className="text-left pb-3 font-medium">Status</th>
                <th className="text-left pb-3 font-medium">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {trips.map((t) => (
                <tr key={t.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 pr-4">
                    <p className="text-slate-200 font-medium text-xs">{t.title || '—'}</p>
                    <p className="text-slate-600 text-xs">{new Date(t.created_at).toLocaleDateString('en-IN')}</p>
                  </td>
                  <td className="py-3 pr-4 text-slate-400 text-xs">{t.state}</td>
                  <td className="py-3 pr-4 text-slate-400 text-xs capitalize">
                    {t.group_type} {t.group_size ? `×${t.group_size}` : ''}
                    {t.home_state && <span className="text-slate-600"> · {t.home_state}</span>}
                  </td>
                  <td className="py-3 pr-4 text-slate-400 text-xs">{t.officer_name || '—'}</td>
                  <td className="py-3 pr-4">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLOR[t.status] || 'bg-slate-800 text-slate-400'}`}>
                      {t.status}
                    </span>
                    {t.eco_compliant && <span className="ml-1 text-green-500 text-xs">🌿</span>}
                  </td>
                  <td className="py-3 text-slate-400 text-xs">
                    {t.feedback_rating ? `⭐ ${t.feedback_rating}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
