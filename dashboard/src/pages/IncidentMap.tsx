import React, { useEffect, useState, useCallback } from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from '@react-google-maps/api';
import axios from 'axios';

const API = 'http://localhost:4000/api';
const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string;

interface Incident {
  id: string;
  place_id: string | null;
  lat: number;
  lng: number;
  type: string;
  description: string | null;
  severity: 'low' | 'medium' | 'high';
  status: 'open' | 'dispatched' | 'resolved';
  reported_by: string;
  officer_note: string | null;
  state: string | null;
  place_name: string | null;
  reported_at: string;
  resolved_at: string | null;
}

const INDIA_CENTER = { lat: 22.5, lng: 80.0 };

const SEVERITY_COLOR: Record<string, string> = {
  low: '#eab308',
  medium: '#f97316',
  high: '#ef4444',
};

const STATUS_COLOR: Record<string, string> = {
  open: '#f97316',
  dispatched: '#3b82f6',
  resolved: '#22c55e',
};

const TYPE_ICON: Record<string, string> = {
  overcrowding: '👥',
  litter: '🗑️',
  safety: '⚠️',
  noise: '📢',
  unauthorised_guide: '🚫',
  infrastructure: '🏗️',
  harassment: '🚨',
  other: '❓',
};

const STATUS_TABS = ['all', 'open', 'dispatched', 'resolved'] as const;
type StatusTab = typeof STATUS_TABS[number];

function severityMarkerIcon(severity: string): google.maps.Symbol {
  const color = SEVERITY_COLOR[severity] ?? '#f97316';
  return {
    path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
    fillColor: color,
    fillOpacity: 1,
    strokeColor: '#fff',
    strokeWeight: 1.5,
    scale: 1.6,
    anchor: new google.maps.Point(12, 22),
  };
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function IncidentMap() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [selected, setSelected] = useState<Incident | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusTab>('all');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [officerNote, setOfficerNote] = useState('');
  const [mapInstance, setMapInstance] = useState<google.maps.Map | null>(null);

  const { isLoaded, loadError } = useJsApiLoader({ googleMapsApiKey: MAPS_KEY });

  const fetchIncidents = useCallback(() => {
    const params = statusFilter !== 'all' ? { status: statusFilter } : {};
    axios.get<Incident[]>(`${API}/incidents`, { params }).then((r) => {
      setIncidents(r.data);
      setLoading(false);
    });
  }, [statusFilter]);

  useEffect(() => { fetchIncidents(); }, [fetchIncidents]);

  const updateStatus = async (id: string, status: 'dispatched' | 'resolved') => {
    setActionLoading(true);
    try {
      const updated = await axios.patch<Incident>(`${API}/incidents/${id}`, {
        status,
        officer_note: officerNote.trim() || undefined,
      });
      setIncidents((prev) => prev.map((i) => (i.id === id ? updated.data : i)));
      setSelected(updated.data);
      setOfficerNote('');
    } finally {
      setActionLoading(false);
    }
  };

  const displayed = incidents.filter((i) =>
    statusFilter === 'all' ? true : i.status === statusFilter
  );

  const counts = {
    all: incidents.length,
    open: incidents.filter((i) => i.status === 'open').length,
    dispatched: incidents.filter((i) => i.status === 'dispatched').length,
    resolved: incidents.filter((i) => i.status === 'resolved').length,
  };

  if (loadError) return <div className="text-red-400 p-6">Maps failed to load. Check VITE_GOOGLE_MAPS_API_KEY in dashboard/.env.local</div>;

  if (!isLoaded || loading) return (
    <div className="flex items-center justify-center h-96">
      <div className="text-slate-400 flex items-center gap-3">
        <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
        Loading incident map…
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Status filter tabs + summary */}
      <div className="flex items-center gap-3 flex-wrap">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setStatusFilter(tab)}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold capitalize transition-all border
              ${statusFilter === tab
                ? 'bg-orange-500/10 border-orange-500/30 text-orange-400'
                : 'border-slate-700 text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
              }`}
          >
            {tab}
            <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-md
              ${tab === 'open' ? 'bg-orange-500/20 text-orange-400'
                : tab === 'dispatched' ? 'bg-blue-500/20 text-blue-400'
                : tab === 'resolved' ? 'bg-green-500/20 text-green-400'
                : 'bg-slate-700 text-slate-400'}`}>
              {counts[tab]}
            </span>
          </button>
        ))}
        <div className="ml-auto flex items-center gap-4 text-xs text-slate-500">
          {Object.entries(SEVERITY_COLOR).map(([sev, color]) => (
            <span key={sev} className="flex items-center gap-1 capitalize">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />{sev}
            </span>
          ))}
        </div>
      </div>

      {/* Map + side panel */}
      <div className="flex gap-4" style={{ height: 540 }}>
        {/* Map */}
        <div className="flex-1 rounded-xl overflow-hidden border border-slate-700">
          <GoogleMap
            mapContainerStyle={{ width: '100%', height: '100%' }}
            center={INDIA_CENTER}
            zoom={5}
            onLoad={setMapInstance}
            onUnmount={() => setMapInstance(null)}
            options={{
              styles: darkMapStyles,
              disableDefaultUI: false,
              zoomControl: true,
              streetViewControl: false,
              mapTypeControl: false,
            }}
          >
            {displayed.map((inc) => (
              <Marker
                key={inc.id}
                position={{ lat: Number(inc.lat), lng: Number(inc.lng) }}
                icon={severityMarkerIcon(inc.severity)}
                title={`${inc.type} — ${inc.status}`}
                onClick={() => {
                  setSelected(inc);
                  setOfficerNote('');
                }}
              />
            ))}

            {selected && (
              <InfoWindow
                position={{ lat: Number(selected.lat), lng: Number(selected.lng) }}
                onCloseClick={() => setSelected(null)}
              >
                <div style={{ fontFamily: 'sans-serif', maxWidth: 220 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {TYPE_ICON[selected.type] ?? '❓'} {selected.type.replace(/_/g, ' ')}
                  </div>
                  <div style={{ fontSize: 11, color: '#555', marginTop: 2 }}>
                    {selected.place_name ?? 'Unknown location'} · {selected.state}
                  </div>
                  <div style={{
                    marginTop: 6, fontSize: 11, fontWeight: 600,
                    color: STATUS_COLOR[selected.status],
                  }}>
                    ● {selected.status.toUpperCase()}
                  </div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </div>

        {/* Side panel */}
        <div className="w-80 flex flex-col bg-slate-800/60 rounded-xl border border-slate-700 overflow-hidden">
          {selected ? (
            /* Selected incident detail */
            <div className="flex-1 overflow-y-auto">
              <div className="p-4 border-b border-slate-700 flex items-start justify-between">
                <div>
                  <div className="text-white font-bold text-sm">
                    {TYPE_ICON[selected.type] ?? '❓'} {selected.type.replace(/_/g, ' ')}
                  </div>
                  <div className="text-slate-400 text-xs mt-0.5">
                    {selected.place_name ?? 'Unknown'} · {selected.state}
                  </div>
                  <div className="text-slate-500 text-xs">{timeAgo(selected.reported_at)}</div>
                </div>
                <button onClick={() => setSelected(null)} className="text-slate-500 hover:text-slate-300 text-lg leading-none">×</button>
              </div>

              <div className="p-4 space-y-3">
                {/* Badges */}
                <div className="flex gap-2">
                  <span className="px-2 py-0.5 rounded-md text-xs font-semibold capitalize"
                    style={{ background: SEVERITY_COLOR[selected.severity] + '22', color: SEVERITY_COLOR[selected.severity] }}>
                    {selected.severity} severity
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-xs font-semibold capitalize"
                    style={{ background: STATUS_COLOR[selected.status] + '22', color: STATUS_COLOR[selected.status] }}>
                    {selected.status}
                  </span>
                </div>

                {selected.description && (
                  <div>
                    <div className="text-xs text-slate-500 mb-1">Description</div>
                    <div className="text-sm text-slate-300 bg-slate-700/50 rounded-lg p-2.5">
                      {selected.description}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                  <div>
                    <div className="text-slate-600">Reported by</div>
                    <div className="text-slate-300 capitalize">{selected.reported_by}</div>
                  </div>
                  <div>
                    <div className="text-slate-600">Coordinates</div>
                    <div className="text-slate-300 font-mono text-[10px]">
                      {Number(selected.lat).toFixed(4)}, {Number(selected.lng).toFixed(4)}
                    </div>
                  </div>
                </div>

                {selected.officer_note && (
                  <div>
                    <div className="text-xs text-slate-500 mb-1">Officer note</div>
                    <div className="text-sm text-blue-300 bg-blue-900/20 rounded-lg p-2.5 border border-blue-800/30">
                      {selected.officer_note}
                    </div>
                  </div>
                )}

                {selected.resolved_at && (
                  <div className="text-xs text-green-400">
                    Resolved {timeAgo(selected.resolved_at)}
                  </div>
                )}

                {/* Action area */}
                {selected.status !== 'resolved' && (
                  <div className="pt-2 border-t border-slate-700 space-y-2">
                    <div className="text-xs text-slate-500 mb-1">Officer action</div>
                    <textarea
                      value={officerNote}
                      onChange={(e) => setOfficerNote(e.target.value)}
                      placeholder="Add a note (optional)…"
                      rows={2}
                      className="w-full bg-slate-700/60 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-500 resize-none focus:outline-none focus:border-orange-500/50"
                    />
                    <div className="flex gap-2">
                      {selected.status === 'open' && (
                        <button
                          disabled={actionLoading}
                          onClick={() => updateStatus(selected.id, 'dispatched')}
                          className="flex-1 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-500/30 rounded-lg py-2 text-sm font-semibold transition-all disabled:opacity-50"
                        >
                          {actionLoading ? '…' : '🚓 Dispatch'}
                        </button>
                      )}
                      <button
                        disabled={actionLoading}
                        onClick={() => updateStatus(selected.id, 'resolved')}
                        className="flex-1 bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30 rounded-lg py-2 text-sm font-semibold transition-all disabled:opacity-50"
                      >
                        {actionLoading ? '…' : '✅ Resolve'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Incident list */
            <div className="flex-1 overflow-y-auto">
              <div className="px-4 py-3 border-b border-slate-700 text-xs font-semibold text-slate-400">
                {displayed.length} incident{displayed.length !== 1 ? 's' : ''}
              </div>
              {displayed.length === 0 ? (
                <div className="p-6 text-center text-slate-500 text-sm">No incidents</div>
              ) : (
                displayed.map((inc) => (
                  <div
                    key={inc.id}
                    onClick={() => {
                      setSelected(inc);
                      setOfficerNote('');
                      mapInstance?.panTo({ lat: Number(inc.lat), lng: Number(inc.lng) });
                      mapInstance?.setZoom(12);
                    }}
                    className="px-4 py-3 border-b border-slate-700/50 hover:bg-slate-700/40 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm text-slate-200 font-medium">
                          {TYPE_ICON[inc.type] ?? '❓'} {inc.type.replace(/_/g, ' ')}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {inc.place_name ?? 'Unknown'}{inc.state ? ` · ${inc.state}` : ''}
                        </div>
                        <div className="text-xs text-slate-600">{timeAgo(inc.reported_at)}</div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold capitalize"
                          style={{ background: SEVERITY_COLOR[inc.severity] + '22', color: SEVERITY_COLOR[inc.severity] }}>
                          {inc.severity}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold capitalize"
                          style={{ background: STATUS_COLOR[inc.status] + '22', color: STATUS_COLOR[inc.status] }}>
                          {inc.status}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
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
