import React, { useState } from 'react';
import OverviewPage from './pages/Overview';
import OfficersPage from './pages/Officers';
import PlacesPage from './pages/Places';
import BriefPage from './pages/Brief';
import HeatmapsSideBySide from './pages/HeatmapsSideBySide';

const NAV = [
  { id: 'overview',  label: 'Overview',   icon: '📊' },
  { id: 'officers',  label: 'Officers',   icon: '👮' },
  { id: 'places',    label: 'Places',     icon: '🗺️' },
  { id: 'heatmaps',  label: 'Heat Maps',  icon: '🔥' },
  { id: 'brief',     label: 'AI Brief',   icon: '📋' },
];

export default function App() {
  const [page, setPage] = useState('overview');

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="w-56 bg-slate-900 border-r border-slate-800 flex flex-col p-4 fixed h-full">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center text-white font-bold text-sm">भ</div>
            <div>
              <p className="text-white font-semibold text-sm leading-none">Bharat Sarthi</p>
              <p className="text-slate-500 text-xs">Govt Dashboard</p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
            <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
            Live · Ministry of Tourism
          </div>
        </div>

        <nav className="space-y-1 flex-1">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setPage(n.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
                ${page === n.id
                  ? 'bg-orange-500/10 text-orange-400 border border-orange-500/20'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
            >
              <span>{n.icon}</span>
              {n.label}
              {n.id === 'brief' && (
                <span className="ml-auto text-xs bg-orange-500/20 text-orange-400 px-1.5 py-0.5 rounded-md">AI</span>
              )}
            </button>
          ))}
        </nav>

        <div className="mt-auto pt-4 border-t border-slate-800 space-y-2">
          <a href="http://localhost:3000" target="_blank" rel="noreferrer"
            className="flex items-center gap-2 text-xs text-slate-500 hover:text-slate-300 transition-colors">
            <span>↗</span> Citizen App
          </a>
          <a href="http://localhost:3000/discover" target="_blank" rel="noreferrer"
            className="flex items-center gap-2 text-xs text-slate-500 hover:text-slate-300 transition-colors">
            <span>↗</span> Discovery Cards
          </a>
        </div>
      </aside>

      {/* Main content */}
      <main className="ml-56 flex-1 p-6">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">
              {NAV.find((n) => n.id === page)?.label}
            </h1>
            <p className="text-slate-500 text-sm">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
        </header>

        {page === 'overview'  && <OverviewPage />}
        {page === 'officers'  && <OfficersPage />}
        {page === 'places'    && <PlacesPage />}
        {page === 'heatmaps'  && <HeatmapsSideBySide />}
        {page === 'brief'     && <BriefPage />}
      </main>
    </div>
  );
}
