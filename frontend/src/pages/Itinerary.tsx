import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { itineraryApi, Place, Officer } from '../api/client';
import SarthiMap from '../components/Map/SarthiMap';

const API = 'http://localhost:4000/api';

const ISSUE_TYPES = [
  { value: 'overcrowding',       label: '👥 Overcrowding' },
  { value: 'litter',             label: '🗑️ Litter / Garbage' },
  { value: 'safety',             label: '⚠️ Safety concern' },
  { value: 'noise',              label: '📢 Noise / disturbance' },
  { value: 'unauthorised_guide', label: '🚫 Unauthorised guide' },
  { value: 'infrastructure',     label: '🏗️ Infrastructure damage' },
  { value: 'harassment',         label: '🚨 Harassment' },
  { value: 'other',              label: '❓ Other' },
];

const EMOTION_COLOR: Record<string, string> = {
  wonder: 'bg-purple-100 text-purple-700',
  joy: 'bg-yellow-100 text-yellow-700',
  calm: 'bg-blue-100 text-blue-700',
  festive: 'bg-orange-100 text-orange-700',
  reverence: 'bg-indigo-100 text-indigo-700',
  awe: 'bg-pink-100 text-pink-700',
};

interface TripData {
  id: string;
  narrative: string;
  state: string;
  title: string;
  emotion_map: string[];
  eco_compliant: boolean;
  officer_name: string;
  officer_phone: string;
  officer_languages: string[];
  officer_rating: number;
  stops: Array<Place & { day: number; time_slot: string; place_name: string; place_lat: number; place_lng: number }>;
}

export default function ItineraryPage() {
  const { trip_id } = useParams<{ trip_id: string }>();
  const navigate = useNavigate();
  const [trip, setTrip] = useState<TripData | null>(null);
  const [activeTab, setActiveTab] = useState<'journey' | 'map' | 'places'>('journey');
  const [loading, setLoading] = useState(true);
  const [showReport, setShowReport] = useState(false);
  const [reportForm, setReportForm] = useState({ type: 'litter', description: '', severity: 'medium', stopIdx: 0 });
  const [reporting, setReporting] = useState(false);
  const [reportDone, setReportDone] = useState(false);

  useEffect(() => {
    if (!trip_id) return;
    itineraryApi.get(trip_id).then(({ data }) => {
      setTrip(data as TripData);
      setLoading(false);
    });
  }, [trip_id]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-stone-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-saffron-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-stone-600">Sarthi is crafting your journey...</p>
        </div>
      </div>
    );
  }

  if (!trip) return <div className="h-screen flex items-center justify-center">Trip not found</div>;

  const mapPlaces: Place[] = (trip.stops || []).map((s) => ({
    id: s.id || '',
    name: s.place_name,
    state: trip.state,
    lat: s.place_lat,
    lng: s.place_lng,
    category: '',
    description: '',
    unique_fact: '',
    emotions: [],
    best_times: [],
    group_types: [],
    accessibility: false,
    eco_zone: false,
  }));

  const submitReport = async () => {
    const stop = trip.stops[reportForm.stopIdx];
    if (!stop) return;
    setReporting(true);
    try {
      await axios.post(`${API}/incidents`, {
        place_id: stop.id || null,
        lat: stop.place_lat,
        lng: stop.place_lng,
        type: reportForm.type,
        description: reportForm.description || null,
        severity: reportForm.severity,
        state: trip.state,
        place_name: stop.place_name,
        reported_by: 'citizen',
      });
      setReportDone(true);
      setTimeout(() => { setShowReport(false); setReportDone(false); }, 2000);
    } finally {
      setReporting(false);
    }
  };

  const dayGroups: Record<number, typeof trip.stops> = {};
  (trip.stops || []).forEach((s) => {
    if (!dayGroups[s.day]) dayGroups[s.day] = [];
    dayGroups[s.day].push(s);
  });

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Header */}
      <header className="bg-white border-b border-stone-100 px-4 py-4 sticky top-0 z-10">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate('/')} className="text-stone-500 p-1">←</button>
          <div>
            <h1 className="font-bold text-stone-800 text-sm">{trip.title}</h1>
            <p className="text-xs text-stone-500">{trip.state}</p>
          </div>
          {trip.eco_compliant && (
            <span className="ml-auto text-xs bg-green-100 text-green-700 px-3 py-1 rounded-full font-medium">
              🌿 Eco certified
            </span>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-stone-100 rounded-xl p-1">
          {(['journey', 'map', 'places'] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 rounded-lg text-xs font-medium transition-all capitalize
                ${activeTab === tab ? 'bg-white text-saffron-700 shadow-sm' : 'text-stone-500'}`}>
              {tab === 'journey' ? '📖 Journey' : tab === 'map' ? '🗺️ Map' : '📍 Places'}
            </button>
          ))}
        </div>
      </header>

      <div className="max-w-2xl mx-auto">
        {/* Officer card */}
        <div className="mx-4 mt-4 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-saffron-500 to-orange-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
            {trip.officer_name?.[0]}
          </div>
          <div className="flex-1">
            <p className="font-semibold text-stone-800">{trip.officer_name}</p>
            <p className="text-xs text-stone-500">
              Verified Officer · {trip.officer_languages?.join(', ')} · ⭐ {trip.officer_rating}
            </p>
          </div>
          <a href={`tel:${trip.officer_phone}`}
            className="text-xs bg-saffron-600 text-white px-4 py-2 rounded-xl font-medium">
            Call Ji
          </a>
        </div>

        {/* Emotions */}
        {trip.emotion_map?.length > 0 && (
          <div className="flex gap-2 px-4 mt-3">
            {trip.emotion_map.map((e) => (
              <span key={e} className={`emotion-tag ${EMOTION_COLOR[e] || 'bg-stone-100 text-stone-600'}`}>
                {e}
              </span>
            ))}
          </div>
        )}

        {/* Tab content */}
        <div className="p-4">
          {activeTab === 'journey' && (
            <div>
              <div className="card">
                <h2 className="font-semibold text-stone-800 mb-4 flex items-center gap-2">
                  <span className="text-saffron-600">📖</span> Your Journey Narrative
                </h2>
                <div className="prose prose-stone prose-sm max-w-none">
                  {(trip.narrative || '').split('\n\n').map((para, i) => (
                    <p key={i} className="text-stone-700 leading-relaxed mb-3 text-sm">{para}</p>
                  ))}
                </div>
              </div>

              {/* Day breakdown */}
              {Object.entries(dayGroups).map(([day, stops]) => (
                <div key={day} className="mt-4 card">
                  <h3 className="font-semibold text-stone-700 mb-3 text-sm">Day {day}</h3>
                  <div className="space-y-3">
                    {stops.map((stop, i) => (
                      <div key={i} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="w-7 h-7 rounded-full bg-saffron-100 text-saffron-700 text-xs font-bold flex items-center justify-center flex-shrink-0">
                            {i + 1}
                          </div>
                          {i < stops.length - 1 && <div className="w-0.5 h-full bg-stone-200 mt-1" />}
                        </div>
                        <div className="pb-3 flex-1">
                          <p className="font-medium text-stone-800 text-sm">{stop.place_name}</p>
                          <p className="text-xs text-stone-500">{stop.time_slot}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'map' && (
            <div className="h-[500px] rounded-2xl overflow-hidden">
              <SarthiMap places={mapPlaces} />
            </div>
          )}

          {activeTab === 'places' && (
            <div className="space-y-3">
              {(trip.stops || []).map((stop, i) => (
                <div key={i} className="card flex gap-4">
                  <div className="w-10 h-10 rounded-xl bg-saffron-100 flex items-center justify-center text-saffron-700 font-bold text-lg flex-shrink-0">
                    {i + 1}
                  </div>
                  <div>
                    <p className="font-semibold text-stone-800 text-sm">{stop.place_name}</p>
                    <p className="text-xs text-stone-500">Day {stop.day} · {stop.time_slot}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Floating Report Issue button */}
      <button
        onClick={() => { setShowReport(true); setReportDone(false); }}
        className="fixed bottom-6 right-6 z-30 bg-red-500 hover:bg-red-600 text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2 font-semibold text-sm transition-all active:scale-95"
      >
        🚨 Report Issue
      </button>

      {/* Report modal */}
      {showReport && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-stone-800">Report an Issue</h2>
                <p className="text-xs text-stone-500">Our officers will attend shortly</p>
              </div>
              <button onClick={() => setShowReport(false)} className="text-stone-400 text-2xl leading-none hover:text-stone-600">×</button>
            </div>

            {reportDone ? (
              <div className="px-6 py-10 text-center">
                <div className="text-4xl mb-3">✅</div>
                <p className="font-semibold text-stone-800">Report submitted!</p>
                <p className="text-sm text-stone-500 mt-1">Officers will respond soon.</p>
              </div>
            ) : (
              <div className="px-6 py-4 space-y-4">
                {/* Location picker */}
                <div>
                  <label className="text-xs font-semibold text-stone-600 mb-1 block">Which place?</label>
                  <select
                    value={reportForm.stopIdx}
                    onChange={(e) => setReportForm((f) => ({ ...f, stopIdx: parseInt(e.target.value) }))}
                    className="w-full border border-stone-200 rounded-xl px-3 py-2.5 text-sm text-stone-800 focus:outline-none focus:border-orange-400"
                  >
                    {trip.stops.map((s, i) => (
                      <option key={i} value={i}>{s.place_name}</option>
                    ))}
                  </select>
                </div>

                {/* Issue type */}
                <div>
                  <label className="text-xs font-semibold text-stone-600 mb-2 block">Issue type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {ISSUE_TYPES.map((t) => (
                      <button
                        key={t.value}
                        onClick={() => setReportForm((f) => ({ ...f, type: t.value }))}
                        className={`text-xs py-2 px-3 rounded-xl border transition-all text-left
                          ${reportForm.type === t.value
                            ? 'bg-red-50 border-red-300 text-red-700 font-semibold'
                            : 'border-stone-200 text-stone-600 hover:border-stone-300'
                          }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="text-xs font-semibold text-stone-600 mb-1 block">Describe (optional)</label>
                  <textarea
                    value={reportForm.description}
                    onChange={(e) => setReportForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="What happened?"
                    rows={2}
                    className="w-full border border-stone-200 rounded-xl px-3 py-2.5 text-sm text-stone-800 placeholder-stone-400 resize-none focus:outline-none focus:border-orange-400"
                  />
                </div>

                {/* Severity */}
                <div>
                  <label className="text-xs font-semibold text-stone-600 mb-2 block">Severity</label>
                  <div className="flex gap-2">
                    {(['low', 'medium', 'high'] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => setReportForm((f) => ({ ...f, severity: s }))}
                        className={`flex-1 py-2 rounded-xl border text-xs font-semibold capitalize transition-all
                          ${reportForm.severity === s
                            ? s === 'high' ? 'bg-red-50 border-red-400 text-red-700'
                              : s === 'medium' ? 'bg-orange-50 border-orange-400 text-orange-700'
                              : 'bg-yellow-50 border-yellow-400 text-yellow-700'
                            : 'border-stone-200 text-stone-500 hover:border-stone-300'
                          }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  disabled={reporting}
                  onClick={submitReport}
                  className="w-full bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white py-3 rounded-2xl font-semibold text-sm transition-all"
                >
                  {reporting ? 'Submitting…' : 'Submit Report'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
