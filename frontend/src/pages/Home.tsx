import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useProfileStore } from '../store/profileStore';

const STATES = ['Rajasthan', 'Kerala', 'Uttar Pradesh', 'Tamil Nadu', 'Karnataka', 'West Bengal', 'Gujarat', 'Odisha'];
const EMOTIONS = [
  { label: 'Wonder', icon: '✨', color: 'from-purple-400 to-indigo-500' },
  { label: 'Joy', icon: '🌟', color: 'from-yellow-400 to-orange-500' },
  { label: 'Calm', icon: '🌊', color: 'from-blue-400 to-cyan-500' },
  { label: 'Festive', icon: '🎊', color: 'from-red-400 to-pink-500' },
];

export default function Home() {
  const navigate = useNavigate();
  const { setInitialContext } = useProfileStore();
  const [selectedEmotion, setSelectedEmotion] = useState<string | null>(null);
  const [selectedState, setSelectedState] = useState<string | null>(null);

  const startJourney = (emotion?: string, state?: string) => {
    setInitialContext(emotion || selectedEmotion, state || selectedState);
    navigate('/onboarding');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-900 via-stone-800 to-amber-900">
      {/* Header */}
      <header className="px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-saffron-500 flex items-center justify-center text-white font-bold text-lg shadow-lg">
            भ
          </div>
          <div>
            <h1 className="text-white font-bold text-xl leading-none">Bharat Sarthi</h1>
            <p className="text-amber-300 text-xs">भारत सारथी</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-stone-400">
          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          Government of India · Ministry of Tourism
        </div>
      </header>

      {/* Hero */}
      <main className="px-6 pt-10 pb-20 max-w-2xl mx-auto">
        <div className="text-center mb-12">
          <p className="text-amber-400 text-sm font-medium tracking-widest uppercase mb-4">
            Your AI Cultural Guide
          </p>
          <h2 className="text-4xl font-bold text-white leading-tight mb-4">
            Discover India Through<br />
            <span className="text-saffron-400">Your Eyes</span>
          </h2>
          <p className="text-stone-300 text-lg leading-relaxed">
            Tell Sarthi who you are, and she builds you a personalised cultural journey —
            verified local guides, real place intelligence, and moments your family will never forget.
          </p>
        </div>

        {/* Emotion cards */}
        <div className="grid grid-cols-2 gap-3 mb-10">
          {EMOTIONS.map((e) => (
            <div key={e.label}
              className={`bg-gradient-to-br ${e.color} rounded-2xl p-5 text-white cursor-pointer hover:scale-105 transition-transform ${selectedEmotion === e.label ? 'ring-4 ring-white/60 scale-105' : ''}`}
              onClick={() => setSelectedEmotion(selectedEmotion === e.label ? null : e.label)}>
              <div className="text-3xl mb-2">{e.icon}</div>
              <p className="font-semibold">Feel {e.label}</p>
            </div>
          ))}
        </div>

        {/* State pills */}
        <div className="flex flex-wrap gap-2 justify-center mb-10">
          {STATES.map((s) => (
            <button key={s}
              onClick={() => setSelectedState(selectedState === s ? null : s)}
              className={`px-4 py-2 text-white text-sm rounded-full border transition-all ${selectedState === s ? 'bg-saffron-500 border-saffron-400 font-semibold' : 'bg-white/10 hover:bg-white/20 border-white/20'}`}>
              {s}
            </button>
          ))}
        </div>

        {/* CTA */}
        <div className="text-center">
          <button
            onClick={() => startJourney()}
            className="btn-saffron text-lg px-10 py-4 shadow-xl"
          >
            Start My Journey with Sarthi →
          </button>
          {(selectedEmotion || selectedState) && (
            <p className="text-amber-300 text-sm mt-3">
              {selectedEmotion && `✨ ${selectedEmotion}`}{selectedEmotion && selectedState && ' · '}{selectedState && `📍 ${selectedState}`} selected
            </p>
          )}
          <p className="text-stone-500 text-xs mt-4">Free · Multilingual · Government verified guides</p>
          <Link to="/discover"
            className="inline-block mt-4 text-amber-400 hover:text-amber-300 text-sm underline underline-offset-2 transition-colors">
            Or explore places first →
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mt-14">
          {[
            { label: 'States', value: '28' },
            { label: 'Languages', value: '22' },
            { label: 'Officers', value: '5K+' },
          ].map((s) => (
            <div key={s.label} className="text-center">
              <p className="text-2xl font-bold text-saffron-400">{s.value}</p>
              <p className="text-stone-400 text-xs mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
