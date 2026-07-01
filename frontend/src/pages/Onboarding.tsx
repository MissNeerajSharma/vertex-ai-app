import React from 'react';
import { useNavigate } from 'react-router-dom';
import ChatWindow from '../components/Chat/ChatWindow';
import { useProfileStore } from '../store/profileStore';

export default function Onboarding() {
  const navigate = useNavigate();
  const { tripId, phase } = useProfileStore();

  React.useEffect(() => {
    if (phase === 'itinerary' && tripId) {
      navigate(`/itinerary/${tripId}`);
    }
  }, [phase, tripId]);

  return (
    <div className="h-screen flex flex-col bg-stone-50">
      {/* Header */}
      <header className="bg-white border-b border-stone-100 px-4 py-3 flex items-center gap-3 flex-shrink-0">
        <button onClick={() => navigate('/')} className="text-stone-500 hover:text-stone-800 p-1">
          ←
        </button>
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-saffron-500 to-orange-600 flex items-center justify-center text-white font-bold">
          S
        </div>
        <div>
          <p className="font-semibold text-stone-800 text-sm leading-none">Sarthi</p>
          <p className="text-xs text-green-500 flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full" /> Online
          </p>
        </div>
        <div className="ml-auto text-xs text-stone-400">
          AI · Government of India
        </div>
      </header>

      {/* Chat */}
      <div className="flex-1 overflow-hidden">
        <ChatWindow />
      </div>
    </div>
  );
}
