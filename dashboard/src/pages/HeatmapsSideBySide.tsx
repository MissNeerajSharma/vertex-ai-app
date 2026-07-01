import React from 'react';
import EmotionHeatmap from './EmotionHeatmap';
import IncidentMap from './IncidentMap';

export default function HeatmapsSideBySide() {
  return (
    <div className="flex flex-col h-full">
      <div className="grid grid-cols-2 gap-4" style={{ minHeight: 0 }}>
        {/* Left: Emotion Heatmap */}
        <div className="flex flex-col overflow-hidden">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-orange-400 text-base">🔥</span>
            <h2 className="text-sm font-semibold text-slate-200">Emotion Heatmap</h2>
            <span className="text-xs text-slate-500 ml-1">– emotion match by place</span>
          </div>
          <div className="overflow-y-auto pr-1" style={{ maxHeight: 'calc(100vh - 160px)' }}>
            <EmotionHeatmap />
          </div>
        </div>

        {/* Divider */}
        <div className="absolute inset-y-0 left-1/2 w-px bg-slate-700/50 pointer-events-none" />

        {/* Right: Incident Map */}
        <div className="flex flex-col overflow-hidden">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-red-400 text-base">🚨</span>
            <h2 className="text-sm font-semibold text-slate-200">Incident Map</h2>
            <span className="text-xs text-slate-500 ml-1">– live field alerts</span>
          </div>
          <div className="overflow-y-auto pr-1" style={{ maxHeight: 'calc(100vh - 160px)' }}>
            <IncidentMap />
          </div>
        </div>
      </div>
    </div>
  );
}
