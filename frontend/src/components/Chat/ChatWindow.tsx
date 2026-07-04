import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useProfileStore } from '../../store/profileStore';
import { chatApi, itineraryApi } from '../../api/client';
import ChatBubble from './ChatBubble';

// Module-level flag — survives React StrictMode double-mount
let _sessionBootstrapped = false;

const EMOTION_COLORS: Record<string, string> = {
  wonder: 'bg-purple-100 text-purple-700',
  joy: 'bg-yellow-100 text-yellow-700',
  calm: 'bg-blue-100 text-blue-700',
  festive: 'bg-orange-100 text-orange-700',
  reverence: 'bg-indigo-100 text-indigo-700',
  awe: 'bg-pink-100 text-pink-700',
};

interface StreamingMessage {
  role: 'assistant';
  content: string;
  ts: string;
  streaming: boolean;
}

type DisplayMessage =
  | { role: 'user' | 'assistant'; content: string; ts: string; streaming?: false }
  | StreamingMessage;

export default function ChatWindow() {
  const [input, setInput] = useState('');
  const [streamingMsg, setStreamingMsg] = useState<StreamingMessage | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const {
    personId, sessionId, messages, phase, isTyping, profile, isReturning, personHistory,
    initialEmotion, initialState, emotionCatalog,
    setSession, addMessage, setPhase, setProfile, setItinerary, setTyping, setPersonHistory,
    setEmotionCatalog,
  } = useProfileStore();

  useEffect(() => {
    if (!sessionId && !_sessionBootstrapped) {
      _sessionBootstrapped = true;
      chatApi.start(personId, initialEmotion, initialState).then(({ data }) => {
        setSession(data.session_id);
        addMessage({ role: 'assistant', content: data.message.content, ts: data.message.ts });
        setPhase('onboarding');
        setPersonHistory(data.person_history, data.is_returning);
        setEmotionCatalog(data.emotion_catalog || []);
      });
    }
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingMsg?.content, isTyping]);

  const sendMessage = useCallback(async () => {
    if (!input.trim() || !sessionId || isTyping) return;

    const text = input.trim();
    const userMsg = { role: 'user' as const, content: text, ts: new Date().toISOString() };
    addMessage(userMsg);
    setInput('');
    setTyping(true);

    // Begin streaming assistant message
    const streamPlaceholder: StreamingMessage = {
      role: 'assistant',
      content: '',
      ts: new Date().toISOString(),
      streaming: true,
    };
    setStreamingMsg(streamPlaceholder);

    abortRef.current = new AbortController();

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, message: text }),
        signal: abortRef.current.signal,
      });

      if (!response.ok || !response.body) throw new Error('Stream failed');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';
      let profileReady = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n').filter((l) => l.startsWith('data: '));

        for (const line of lines) {
          try {
            const payload = JSON.parse(line.slice(6)) as {
              token?: string;
              done?: boolean;
              full?: string;
            };

            if (payload.token) {
              fullContent += payload.token;
              setStreamingMsg((prev) =>
                prev ? { ...prev, content: fullContent } : null
              );
            }

            if (payload.done && payload.full) {
              fullContent = payload.full;
              profileReady = fullContent.includes('PROFILE_COMPLETE');
            }
          } catch {
            // malformed SSE line
          }
        }
      }

      // Flush streaming message into store
      setStreamingMsg(null);
      setTyping(false);

      const cleanContent = fullContent.replace('PROFILE_COMPLETE', '').trim();
      addMessage({ role: 'assistant', content: cleanContent, ts: new Date().toISOString() });

      if (profileReady) {
        setPhase('profiled');
        // Fetch extracted profile from DB
        try {
          const profileRes = await fetch(`/api/chat/${sessionId}`);
          if (profileRes.ok) {
            // Profile is auto-saved by backend on PROFILE_COMPLETE
            // Trigger itinerary generation readiness — profile fetched from store
          }
        } catch {
          // non-fatal
        }
      }
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return;
      setStreamingMsg(null);
      setTyping(false);
      addMessage({
        role: 'assistant',
        content: 'Sorry, something went wrong. Please try again.',
        ts: new Date().toISOString(),
      });
    }
  }, [input, sessionId, isTyping]);

  const generateItinerary = async () => {
    if (!sessionId) return;
    setTyping(true);

    try {
      const { data } = await itineraryApi.generate(sessionId);
      setTyping(false);
      setItinerary(data.trip_id, data.narrative, data.places, data.officer);
      if (data.profile) setProfile(data.profile as Record<string, unknown>);
    } catch {
      setTyping(false);
    }
  };

  const displayMessages: DisplayMessage[] = [...messages];

  return (
    <div className="flex flex-col h-full">
      {/* Returning user banner */}
      {isReturning && personHistory && (
        <div className="mx-4 mt-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex items-center gap-3">
          <span className="text-lg">🙏</span>
          <div>
            <p className="text-xs font-semibold text-amber-800">Welcome back, traveller!</p>
            <p className="text-xs text-amber-600">
              {personHistory.session_count - 1} past journey{personHistory.session_count > 2 ? 's' : ''} ·{' '}
              {(personHistory.destinations || []).slice(-2).join(', ') || 'India'}
              {' '}· Sarthi remembers you
            </p>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* Feeling catalog — real places that fit the chosen emotion, grounds Sarthi's conversation */}
        {emotionCatalog.length > 0 && (
          <div className="mb-2">
            <p className="text-xs font-semibold text-stone-500 mb-2 px-1">
              ✨ Places that capture {initialEmotion?.toLowerCase() || 'this feeling'}
            </p>
            <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
              {emotionCatalog.map((p) => (
                <div
                  key={p.place_id}
                  className="flex-shrink-0 w-40 bg-white border border-stone-200 rounded-xl overflow-hidden shadow-sm"
                >
                  {p.image_url && (
                    <img
                      src={p.image_url}
                      alt={p.place_name}
                      className="w-full h-24 object-cover"
                      loading="lazy"
                    />
                  )}
                  <div className="p-2">
                    <p className="text-xs font-semibold text-stone-800 truncate">{p.place_name}</p>
                    <p className="text-[10px] text-stone-500 mb-1">{p.state}</p>
                    {p.cultural_note && (
                      <p className="text-[10px] text-stone-600 line-clamp-2">{p.cultural_note}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {displayMessages.map((msg, i) => (
          <ChatBubble key={i} message={msg} />
        ))}

        {/* Streaming message (live token display) */}
        {streamingMsg && (
          <ChatBubble
            message={streamingMsg}
            streaming
          />
        )}

        {/* Typing indicator when waiting for first token */}
        {isTyping && !streamingMsg && (
          <div className="flex items-end gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-saffron-500 to-orange-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">S</div>
            <div className="bg-white border border-stone-200 rounded-2xl rounded-bl-sm px-4 py-3 chat-bubble">
              <div className="flex gap-1">
                <span className="typing-dot w-2 h-2 bg-stone-400 rounded-full" />
                <span className="typing-dot w-2 h-2 bg-stone-400 rounded-full" />
                <span className="typing-dot w-2 h-2 bg-stone-400 rounded-full" />
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Profile ready banner */}
      {phase === 'profiled' && (
        <div className="mx-4 mb-4 bg-gradient-to-r from-saffron-50 to-amber-50 border border-saffron-200 rounded-2xl p-4">
          <p className="text-sm font-semibold text-saffron-800 mb-2">✨ Sarthi has understood your journey!</p>
          {profile && (
            <div className="flex flex-wrap gap-2 mb-3">
              {(profile.group_type as string | undefined) && (
                <span className="emotion-tag bg-stone-100 text-stone-700">
                  👥 {profile.group_type as string}
                  {profile.group_size ? ` × ${profile.group_size as number}` : ''}
                </span>
              )}
              {(profile.destination as string | undefined) && (
                <span className="emotion-tag bg-green-100 text-green-700">
                  📍 {profile.destination as string}
                </span>
              )}
              {(profile.travel_days as number | undefined) && (
                <span className="emotion-tag bg-blue-100 text-blue-700">
                  🗓 {profile.travel_days as number} days
                </span>
              )}
              {(profile.emotions_wanted as string[] | undefined)?.map((e) => (
                <span key={e} className={`emotion-tag ${EMOTION_COLORS[e] || 'bg-gray-100 text-gray-700'}`}>
                  {e}
                </span>
              ))}
            </div>
          )}
          <button
            onClick={generateItinerary}
            disabled={isTyping}
            className="btn-saffron w-full text-center disabled:opacity-40"
          >
            {isTyping ? 'Crafting your journey...' : 'Generate My Personalised Journey →'}
          </button>
        </div>
      )}

      {/* Input */}
      {phase !== 'itinerary' && (
        <div className="p-4 border-t border-stone-100 bg-white">
          <div className="flex gap-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Tell Sarthi about your journey..."
              className="flex-1 border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent"
              disabled={isTyping}
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || isTyping}
              className="btn-saffron disabled:opacity-40 disabled:cursor-not-allowed px-5 py-3"
            >
              ↑
            </button>
          </div>
          <p className="text-xs text-stone-400 text-center mt-2">
            Powered by local AI · Your data stays private
          </p>
        </div>
      )}
    </div>
  );
}
