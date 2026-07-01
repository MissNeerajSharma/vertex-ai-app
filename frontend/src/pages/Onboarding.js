import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
    return (_jsxs("div", { className: "h-screen flex flex-col bg-stone-50", children: [_jsxs("header", { className: "bg-white border-b border-stone-100 px-4 py-3 flex items-center gap-3 flex-shrink-0", children: [_jsx("button", { onClick: () => navigate('/'), className: "text-stone-500 hover:text-stone-800 p-1", children: "\u2190" }), _jsx("div", { className: "w-9 h-9 rounded-full bg-gradient-to-br from-saffron-500 to-orange-600 flex items-center justify-center text-white font-bold", children: "S" }), _jsxs("div", { children: [_jsx("p", { className: "font-semibold text-stone-800 text-sm leading-none", children: "Sarthi" }), _jsxs("p", { className: "text-xs text-green-500 flex items-center gap-1", children: [_jsx("span", { className: "w-1.5 h-1.5 bg-green-500 rounded-full" }), " Online"] })] }), _jsx("div", { className: "ml-auto text-xs text-stone-400", children: "AI \u00B7 Government of India" })] }), _jsx("div", { className: "flex-1 overflow-hidden", children: _jsx(ChatWindow, {}) })] }));
}
