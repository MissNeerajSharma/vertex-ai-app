import React, { useState } from 'react';
import axios from 'axios';

interface BriefResponse {
  brief: string;
  generated_at: string;
  stats: Record<string, unknown>;
}

export default function BriefPage() {
  const [result, setResult] = useState<BriefResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [streamedText, setStreamedText] = useState('');
  const [error, setError] = useState('');

  const generate = async () => {
    setLoading(true);
    setError('');
    setStreamedText('');
    setResult(null);

    try {
      const { data } = await axios.post<BriefResponse>('/api/brief/generate');
      // Simulate typing effect for the brief text
      setResult(data);
      let i = 0;
      const text = data.brief;
      const interval = setInterval(() => {
        i += 3;
        setStreamedText(text.slice(0, i));
        if (i >= text.length) clearInterval(interval);
      }, 16);
    } catch {
      setError('Could not generate brief. Check that Ollama is running.');
    } finally {
      setLoading(false);
    }
  };

  const displayText = result ? streamedText : '';

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header card */}
      <div className="stat-card">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-white font-semibold text-lg mb-1">AI Weekly Brief</h2>
            <p className="text-slate-400 text-sm">
              Sarthi AI reads platform data and writes a plain-language report for the Ministry of Tourism officer.
              No spreadsheets. No jargon.
            </p>
          </div>
          <div className="text-3xl ml-4">📋</div>
        </div>

        <button
          onClick={generate}
          disabled={loading}
          className="mt-5 flex items-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-xl transition-all"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Generating…
            </>
          ) : (
            <>
              ✦ Generate This Week's Brief
            </>
          )}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-900/30 border border-red-800 rounded-2xl p-4 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Brief output */}
      {result && (
        <div className="stat-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold">
                Sarthi Intelligence Brief
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Generated {new Date(result.generated_at).toLocaleString('en-IN')}
              </p>
            </div>
            <span className="text-xs bg-green-900/50 text-green-400 px-3 py-1 rounded-full border border-green-800">
              AI Generated
            </span>
          </div>

          {/* Brief text with typewriter */}
          <div className="bg-slate-800/50 rounded-2xl p-5 border border-slate-700">
            <p className="text-slate-200 leading-relaxed text-sm whitespace-pre-wrap font-light">
              {displayText}
              {streamedText.length < (result.brief?.length ?? 0) && (
                <span className="inline-block w-0.5 h-4 bg-orange-400 ml-0.5 animate-pulse align-text-bottom" />
              )}
            </p>
          </div>

          {/* Raw stats */}
          <details className="mt-4">
            <summary className="text-xs text-slate-500 cursor-pointer hover:text-slate-400 transition-colors">
              View source data used →
            </summary>
            <div className="mt-3 bg-slate-900 rounded-xl p-4 overflow-x-auto">
              <pre className="text-xs text-slate-400 font-mono">
                {JSON.stringify(result.stats, null, 2)}
              </pre>
            </div>
          </details>
        </div>
      )}

      {/* Explainer */}
      {!result && !loading && (
        <div className="stat-card border-dashed">
          <p className="text-slate-500 text-sm text-center py-8">
            Click "Generate" to get an AI-written briefing based on live platform data.
            <br />
            The brief updates every time you generate — reflecting the latest trips, officers, and compliance figures.
          </p>
        </div>
      )}
    </div>
  );
}
