import React, { useEffect, useState, useCallback } from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow, Circle } from '@react-google-maps/api';
import axios from 'axios';

const API = 'http://localhost:4000/api';
const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string;

interface EmotionComparison {
  emotion: string;
  wanted_pct: number;
  felt_pct: number;
}

interface HeatPlace {
  id: string;
  name: string;
  state: string;
  lat: number;
  lng: number;
  category: string;
  crowd_now: number;
  total_visits: number;
  avg_rating: number;
  top_emotion: string;
  match_score: number;
  wanted_emotions: string[];
  felt_emotions: string[];
  emotion_comparison: EmotionComparison[];
  feedback_count: number;
  trip_count: number;
}

const INDIA_CENTER = { lat: 22.5, lng: 80.0 };

const EMOTION_EMOJI: Record<string, string> = {
  wonder: '✨', peace: '🕊️', joy: '😊', excitement: '⚡', reverence: '🙏',
  adventure: '🧗', solitude: '🌿', romance: '❤️', nostalgia: '🌅', awe: '🌌',
  bad: '😞', happy: '😃', fun: '🎉',
};

function matchColor(score: number): string {
  if (score >= 80) return '#22c55e';
  if (score >= 60) return '#eab308';
  if (score >= 30) return '#f97316';
  return '#ef4444';
}

function matchLabel(score: number): string {
  if (score >= 80) return 'Excellent match';
  if (score >= 60) return 'Good match';
  if (score >= 30) return 'Partial match';
  return 'Low match';
}

function markerIcon(color: string, size = 14): google.maps.Symbol {
  return {
    path: google.maps.SymbolPath.CIRCLE,
    scale: size,
    fillColor: color,
    fillOpacity: 0.85,
    strokeColor: '#fff',
    strokeWeight: 2,
  };
}

export default function EmotionHeatmap() {
  const [places, setPlaces] = useState<HeatPlace[]>([]);
  const [selected, setSelected] = useState<HeatPlace | null>(null);
  const [loading, setLoading] = useState(true);
  const [map, setMap] = useState<google.maps.Map | null>(null);

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: MAPS_KEY,
  });

  useEffect(() => {
    axios.get<HeatPlace[]>(`${API}/analytics/heatmap`).then((r) => {
      setPlaces(r.data);
      setLoading(false);
    });
  }, []);

  const onLoad = useCallback((m: google.maps.Map) => setMap(m), []);
  const onUnmount = useCallback(() => setMap(null), []);

  if (loadError) return <div className="text-red-400 p-6">Maps failed to load. Check VITE_GOOGLE_MAPS_API_KEY in dashboard/.env.local</div>;
  if (!isLoaded || loading) return (
    <div className="flex items-center justify-center h-96">
      <div className="text-slate-400 flex items-center gap-3">
        <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
        Loading emotion heatmap…
      </div>
    </div>
  );

  const maxVisits = Math.max(...places.map((p) => p.total_visits || 1), 1);

  return (
    <div className="space-y-4">
      {/* Legend + stats bar */}
      <div className="flex flex-wrap items-center gap-4 bg-slate-800/60 rounded-xl px-4 py-3 border border-slate-700">
        <span className="text-slate-300 text-sm font-semibold">Emotion Match</span>
        {[
          { color: '#22c55e', label: '80–100% Excellent' },
          { color: '#eab308', label: '60–80% Good' },
          { color: '#f97316', label: '30–60% Partial' },
          { color: '#ef4444', label: '0–30% Low' },
        ].map((l) => (
          <div key={l.label} className="flex items-center gap-1.5 text-xs text-slate-400">
            <div className="w-3 h-3 rounded-full" style={{ background: l.color }} />
            {l.label}
          </div>
        ))}
        <div className="ml-auto text-xs text-slate-500">
          Circle size = visit volume · {places.length} places
        </div>
      </div>

      {/* Map */}
      <div className="rounded-xl overflow-hidden border border-slate-700" style={{ height: '540px' }}>
        <GoogleMap
          mapContainerStyle={{ width: '100%', height: '100%' }}
          center={INDIA_CENTER}
          zoom={5}
          onLoad={onLoad}
          onUnmount={onUnmount}
          options={{
            styles: darkMapStyles,
            disableDefaultUI: false,
            zoomControl: true,
            streetViewControl: false,
            mapTypeControl: false,
          }}
        >
          {places.map((place) => {
            const color = matchColor(place.match_score);
            const radius = 4000 + ((place.total_visits || 0) / maxVisits) * 36000;
            return (
              <React.Fragment key={place.id}>
                <Circle
                  center={{ lat: place.lat, lng: place.lng }}
                  radius={radius}
                  options={{
                    fillColor: color,
                    fillOpacity: 0.18,
                    strokeColor: color,
                    strokeOpacity: 0.5,
                    strokeWeight: 1,
                    clickable: false,
                  }}
                />
                <Marker
                  position={{ lat: place.lat, lng: place.lng }}
                  icon={markerIcon(color, 10 + Math.round(((place.total_visits || 0) / maxVisits) * 8))}
                  title={place.name}
                  onClick={() => setSelected(place)}
                />
              </React.Fragment>
            );
          })}

          {selected && (
            <InfoWindow
              position={{ lat: selected.lat, lng: selected.lng }}
              onCloseClick={() => setSelected(null)}
            >
              <div style={{ maxWidth: 280, fontFamily: 'sans-serif', color: '#111' }}>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2 }}>
                  {selected.name}
                </div>
                <div style={{ fontSize: 12, color: '#555', marginBottom: 8 }}>
                  {selected.state} · {selected.category}
                </div>

                {/* Match score badge */}
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  background: matchColor(selected.match_score) + '22',
                  border: `1px solid ${matchColor(selected.match_score)}`,
                  borderRadius: 6, padding: '3px 8px', marginBottom: 10,
                }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: matchColor(selected.match_score) }} />
                  <span style={{ fontWeight: 600, color: matchColor(selected.match_score), fontSize: 12 }}>
                    {selected.match_score}% — {matchLabel(selected.match_score)}
                  </span>
                </div>

                {/* Stats row */}
                <div style={{ display: 'flex', gap: 12, marginBottom: 10, fontSize: 11, color: '#444' }}>
                  <span>👣 {selected.total_visits || 0} visits</span>
                  <span>💬 {selected.feedback_count} reviews</span>
                  <span>⭐ {Number(selected.avg_rating || 0).toFixed(1)}</span>
                </div>

                {/* Top emotion */}
                <div style={{ fontSize: 12, marginBottom: 8, color: '#333' }}>
                  <strong>Top vibe:</strong>{' '}
                  {EMOTION_EMOJI[selected.top_emotion] ?? '🌀'} {selected.top_emotion}
                </div>

                {/* Emotion comparison bars */}
                {selected.emotion_comparison.length > 0 && (
                  <>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#555', marginBottom: 6 }}>
                      Wanted vs Felt
                    </div>
                    {selected.emotion_comparison.slice(0, 6).map((ec) => (
                      <div key={ec.emotion} style={{ marginBottom: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#444', marginBottom: 2 }}>
                          <span>{EMOTION_EMOJI[ec.emotion] ?? '•'} {ec.emotion}</span>
                          <span>{ec.felt_pct}%</span>
                        </div>
                        <div style={{ background: '#e5e7eb', borderRadius: 3, height: 5, overflow: 'hidden' }}>
                          <div style={{
                            width: `${ec.wanted_pct}%`,
                            height: '100%',
                            background: '#f97316',
                            opacity: 0.4,
                            position: 'absolute',
                            borderRadius: 3,
                          }} />
                          <div style={{
                            width: `${ec.felt_pct}%`,
                            height: '100%',
                            background: matchColor(ec.felt_pct),
                            borderRadius: 3,
                          }} />
                        </div>
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: 12, marginTop: 6, fontSize: 10, color: '#888' }}>
                      <span>🟠 Wanted by visitors</span>
                      <span>🟢 Actually felt</span>
                    </div>
                  </>
                )}
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>

      {/* Bottom table */}
      <div className="bg-slate-800/60 rounded-xl border border-slate-700 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700">
          <span className="text-sm font-semibold text-slate-300">All Places — Emotion Match Ranking</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-slate-500 text-xs">
                <th className="text-left px-4 py-2">Place</th>
                <th className="text-left px-4 py-2">State</th>
                <th className="text-left px-4 py-2">Top Emotion</th>
                <th className="text-right px-4 py-2">Match</th>
                <th className="text-right px-4 py-2">Visits</th>
                <th className="text-right px-4 py-2">Feedback</th>
              </tr>
            </thead>
            <tbody>
              {[...places].sort((a, b) => b.match_score - a.match_score).map((p) => (
                <tr
                  key={p.id}
                  onClick={() => {
                    setSelected(p);
                    map?.panTo({ lat: p.lat, lng: p.lng });
                    map?.setZoom(10);
                  }}
                  className="border-b border-slate-700/50 hover:bg-slate-700/40 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-2.5 text-slate-200 font-medium">{p.name}</td>
                  <td className="px-4 py-2.5 text-slate-400">{p.state}</td>
                  <td className="px-4 py-2.5 text-slate-400">
                    {EMOTION_EMOJI[p.top_emotion] ?? '🌀'} {p.top_emotion}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <span className="inline-flex items-center gap-1 font-semibold text-sm"
                      style={{ color: matchColor(p.match_score) }}>
                      {p.match_score}%
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-400">{p.total_visits || 0}</td>
                  <td className="px-4 py-2.5 text-right text-slate-400">{p.feedback_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const darkMapStyles: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#1a1a2e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8ec3b9' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1a1a2e' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#2d3561' }] },
  { featureType: 'administrative.country', elementType: 'labels.text.fill', stylers: [{ color: '#9aa0b4' }] },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#16213e' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2d3561' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0a3d62' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#4e6d70' }] },
];
