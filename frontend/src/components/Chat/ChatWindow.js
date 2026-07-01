import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState, useCallback } from 'react';
import { useProfileStore } from '../../store/profileStore';
import { chatApi, itineraryApi } from '../../api/client';
import ChatBubble from './ChatBubble';
const EMOTION_COLORS = {
    wonder: 'bg-purple-100 text-purple-700',
    joy: 'bg-yellow-100 text-yellow-700',
    calm: 'bg-blue-100 text-blue-700',
    festive: 'bg-orange-100 text-orange-700',
    reverence: 'bg-indigo-100 text-indigo-700',
    awe: 'bg-pink-100 text-pink-700',
};
export default function ChatWindow() {
    const [input, setInput] = useState('');
    const [streamingMsg, setStreamingMsg] = useState(null);
    const bottomRef = useRef(null);
    const abortRef = useRef(null);
    const { sessionId, messages, phase, isTyping, profile, setSession, addMessage, setPhase, setProfile, setItinerary, setTyping, } = useProfileStore();
    useEffect(() => {
        if (!sessionId) {
            chatApi.start().then(({ data }) => {
                setSession(data.session_id);
                addMessage({ role: 'assistant', content: data.message.content, ts: data.message.ts });
                setPhase('onboarding');
            });
        }
    }, []);
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, streamingMsg?.content, isTyping]);
    const sendMessage = useCallback(async () => {
        if (!input.trim() || !sessionId || isTyping)
            return;
        const text = input.trim();
        const userMsg = { role: 'user', content: text, ts: new Date().toISOString() };
        addMessage(userMsg);
        setInput('');
        setTyping(true);
        // Begin streaming assistant message
        const streamPlaceholder = {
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
            if (!response.ok || !response.body)
                throw new Error('Stream failed');
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let fullContent = '';
            let profileReady = false;
            while (true) {
                const { done, value } = await reader.read();
                if (done)
                    break;
                const chunk = decoder.decode(value, { stream: true });
                const lines = chunk.split('\n').filter((l) => l.startsWith('data: '));
                for (const line of lines) {
                    try {
                        const payload = JSON.parse(line.slice(6));
                        if (payload.token) {
                            fullContent += payload.token;
                            setStreamingMsg((prev) => prev ? { ...prev, content: fullContent } : null);
                        }
                        if (payload.done && payload.full) {
                            fullContent = payload.full;
                            profileReady = fullContent.includes('PROFILE_COMPLETE');
                        }
                    }
                    catch {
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
                }
                catch {
                    // non-fatal
                }
            }
        }
        catch (err) {
            if (err.name === 'AbortError')
                return;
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
        if (!sessionId)
            return;
        setTyping(true);
        try {
            const { data } = await itineraryApi.generate(sessionId);
            setTyping(false);
            setItinerary(data.trip_id, data.narrative, data.places, data.officer);
            if (data.profile)
                setProfile(data.profile);
        }
        catch {
            setTyping(false);
        }
    };
    const displayMessages = [...messages];
    return (_jsxs("div", { className: "flex flex-col h-full", children: [_jsxs("div", { className: "flex-1 overflow-y-auto p-4 space-y-3", children: [displayMessages.map((msg, i) => (_jsx(ChatBubble, { message: msg }, i))), streamingMsg && (_jsx(ChatBubble, { message: streamingMsg, streaming: true })), isTyping && !streamingMsg && (_jsxs("div", { className: "flex items-end gap-2", children: [_jsx("div", { className: "w-8 h-8 rounded-full bg-gradient-to-br from-saffron-500 to-orange-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0", children: "S" }), _jsx("div", { className: "bg-white border border-stone-200 rounded-2xl rounded-bl-sm px-4 py-3 chat-bubble", children: _jsxs("div", { className: "flex gap-1", children: [_jsx("span", { className: "typing-dot w-2 h-2 bg-stone-400 rounded-full" }), _jsx("span", { className: "typing-dot w-2 h-2 bg-stone-400 rounded-full" }), _jsx("span", { className: "typing-dot w-2 h-2 bg-stone-400 rounded-full" })] }) })] })), _jsx("div", { ref: bottomRef })] }), phase === 'profiled' && (_jsxs("div", { className: "mx-4 mb-4 bg-gradient-to-r from-saffron-50 to-amber-50 border border-saffron-200 rounded-2xl p-4", children: [_jsx("p", { className: "text-sm font-semibold text-saffron-800 mb-2", children: "\u2728 Sarthi has understood your journey!" }), profile && (_jsxs("div", { className: "flex flex-wrap gap-2 mb-3", children: [profile.group_type && (_jsxs("span", { className: "emotion-tag bg-stone-100 text-stone-700", children: ["\uD83D\uDC65 ", profile.group_type, profile.group_size ? ` × ${profile.group_size}` : ''] })), profile.destination && (_jsxs("span", { className: "emotion-tag bg-green-100 text-green-700", children: ["\uD83D\uDCCD ", profile.destination] })), profile.travel_days && (_jsxs("span", { className: "emotion-tag bg-blue-100 text-blue-700", children: ["\uD83D\uDDD3 ", profile.travel_days, " days"] })), profile.emotions_wanted?.map((e) => (_jsx("span", { className: `emotion-tag ${EMOTION_COLORS[e] || 'bg-gray-100 text-gray-700'}`, children: e }, e)))] })), _jsx("button", { onClick: generateItinerary, disabled: isTyping, className: "btn-saffron w-full text-center disabled:opacity-40", children: isTyping ? 'Crafting your journey...' : 'Generate My Personalised Journey →' })] })), phase !== 'itinerary' && (_jsxs("div", { className: "p-4 border-t border-stone-100 bg-white", children: [_jsxs("div", { className: "flex gap-3", children: [_jsx("input", { value: input, onChange: (e) => setInput(e.target.value), onKeyDown: (e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        sendMessage();
                                    }
                                }, placeholder: "Tell Sarthi about your journey...", className: "flex-1 border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent", disabled: isTyping }), _jsx("button", { onClick: sendMessage, disabled: !input.trim() || isTyping, className: "btn-saffron disabled:opacity-40 disabled:cursor-not-allowed px-5 py-3", children: "\u2191" })] }), _jsx("p", { className: "text-xs text-stone-400 text-center mt-2", children: "Powered by local AI \u00B7 Your data stays private" })] }))] }));
}
