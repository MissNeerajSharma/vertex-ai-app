import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { placesApi } from '../api/client';
const EMOTION_COLORS = {
    wonder: { bg: 'bg-purple-50', text: 'text-purple-700', dot: 'bg-purple-400' },
    joy: { bg: 'bg-yellow-50', text: 'text-yellow-700', dot: 'bg-yellow-400' },
    calm: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-400' },
    festive: { bg: 'bg-orange-50', text: 'text-orange-700', dot: 'bg-orange-400' },
    reverence: { bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-400' },
    awe: { bg: 'bg-pink-50', text: 'text-pink-700', dot: 'bg-pink-400' },
    stillness: { bg: 'bg-teal-50', text: 'text-teal-700', dot: 'bg-teal-400' },
};
const GROUP_ICONS = {
    family: '👨‍👩‍👧‍👦',
    couple: '💑',
    solo: '🧳',
    bus: '🚌',
};
const CATEGORY_GRADIENTS = {
    fort: 'from-amber-800 to-stone-700',
    temple: 'from-orange-700 to-red-800',
    nature: 'from-green-700 to-teal-800',
    heritage: 'from-slate-700 to-stone-800',
    ritual: 'from-yellow-700 to-orange-800',
    art: 'from-purple-700 to-indigo-800',
    palace: 'from-blue-800 to-indigo-900',
};
const STATES = ['All', 'Rajasthan', 'Kerala', 'Uttar Pradesh', 'Tamil Nadu', 'Karnataka', 'West Bengal', 'Gujarat', 'Odisha'];
const EMOTIONS_FILTER = ['All', 'wonder', 'joy', 'calm', 'festive', 'reverence', 'awe'];
function CrowdMeter({ value }) {
    const level = value < 40 ? 'Low' : value < 70 ? 'Moderate' : 'High';
    const color = value < 40 ? 'bg-green-400' : value < 70 ? 'bg-yellow-400' : 'bg-red-400';
    const textColor = value < 40 ? 'text-green-600' : value < 70 ? 'text-yellow-600' : 'text-red-600';
    return (_jsxs("div", { className: "flex items-center gap-2", children: [_jsx("div", { className: "flex-1 h-1.5 bg-stone-200 rounded-full overflow-hidden", children: _jsx("div", { className: `h-full ${color} rounded-full transition-all`, style: { width: `${value}%` } }) }), _jsx("span", { className: `text-xs font-medium ${textColor}`, children: level })] }));
}
function DiscoveryCard({ place, onStartJourney }) {
    const [flipped, setFlipped] = useState(false);
    const gradient = CATEGORY_GRADIENTS[place.category] || 'from-stone-700 to-stone-800';
    const topEmotion = place.emotions?.[0];
    const emotionStyle = topEmotion ? EMOTION_COLORS[topEmotion] : null;
    // Parse emotion_scores to find strongest emotion
    const emotionScores = place.emotion_scores;
    const topEmotionEntry = emotionScores
        ? Object.entries(emotionScores).sort(([, a], [, b]) => b - a)[0]
        : null;
    const strongestEmotion = topEmotionEntry?.[0];
    const strongestScore = topEmotionEntry?.[1];
    return (_jsx("div", { className: "cursor-pointer group", style: { perspective: '1000px' }, onClick: () => setFlipped((f) => !f), children: _jsxs("div", { className: "relative transition-transform duration-500", style: {
                transformStyle: 'preserve-3d',
                transform: flipped ? 'rotateY(180deg)' : 'rotateY(0)',
                height: '340px',
            }, children: [_jsxs("div", { className: `absolute inset-0 bg-gradient-to-br ${gradient} rounded-3xl overflow-hidden shadow-lg`, style: { backfaceVisibility: 'hidden' }, children: [_jsx("div", { className: "absolute top-4 left-4", children: _jsx("span", { className: "text-xs bg-white/20 backdrop-blur-sm text-white px-3 py-1 rounded-full capitalize", children: place.category }) }), place.eco_zone && (_jsx("div", { className: "absolute top-4 right-4", children: _jsx("span", { className: "text-xs bg-green-500/80 text-white px-2 py-1 rounded-full", children: "\uD83C\uDF3F Eco zone" }) })), _jsxs("div", { className: "absolute bottom-0 left-0 right-0 p-5 bg-gradient-to-t from-black/60 via-black/20 to-transparent", children: [_jsx("p", { className: "text-white/70 text-xs mb-1 capitalize", children: place.state }), _jsx("h3", { className: "text-white font-bold text-lg leading-tight mb-2", children: place.name }), _jsx("div", { className: "flex gap-1.5 mb-3 flex-wrap", children: place.emotions?.slice(0, 3).map((e) => {
                                        const style = EMOTION_COLORS[e];
                                        return style ? (_jsxs("span", { className: "flex items-center gap-1 text-xs bg-white/20 backdrop-blur-sm text-white px-2 py-0.5 rounded-full", children: [_jsx("span", { className: `w-1.5 h-1.5 rounded-full ${style.dot}` }), e] }, e)) : null;
                                    }) }), _jsx("div", { className: "flex gap-2", children: place.group_types?.map((g) => (_jsx("span", { title: g, className: "text-base", children: GROUP_ICONS[g] || '👤' }, g))) }), _jsx("p", { className: "text-white/50 text-xs mt-2", children: "Tap to explore \u2192" })] })] }), _jsxs("div", { className: "absolute inset-0 bg-white rounded-3xl overflow-hidden shadow-lg flex flex-col", style: { backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }, children: [_jsx("div", { className: `bg-gradient-to-br ${gradient} h-3 flex-shrink-0` }), _jsxs("div", { className: "flex-1 p-5 overflow-y-auto", children: [_jsx("h3", { className: "font-bold text-stone-800 text-base mb-1", children: place.name }), _jsxs("p", { className: "text-stone-500 text-xs mb-3 capitalize", children: [place.state, " \u00B7 ", place.category] }), strongestEmotion && (_jsxs("div", { className: `${emotionStyle?.bg || 'bg-stone-50'} rounded-xl p-3 mb-3`, children: [_jsx("p", { className: `text-xs font-semibold ${emotionStyle?.text || 'text-stone-600'} mb-1`, children: "What you will feel" }), _jsxs("p", { className: `text-sm font-medium ${emotionStyle?.text || 'text-stone-700'} capitalize`, children: [strongestEmotion, strongestScore && _jsxs("span", { className: "text-xs font-normal ml-1 opacity-70", children: ["(", Math.round(strongestScore * 100), "% confidence)"] })] })] })), _jsx("p", { className: "text-stone-600 text-xs leading-relaxed mb-3", children: place.description }), place.unique_fact && (_jsxs("div", { className: "bg-amber-50 border border-amber-100 rounded-xl p-3 mb-3", children: [_jsx("p", { className: "text-xs font-semibold text-amber-700 mb-1", children: "\uD83D\uDCA1 Did you know" }), _jsx("p", { className: "text-xs text-amber-800 leading-relaxed", children: place.unique_fact })] })), _jsxs("div", { className: "grid grid-cols-2 gap-3 mb-3", children: [place.avg_rating !== undefined && (_jsxs("div", { className: "bg-stone-50 rounded-xl p-2 text-center", children: [_jsxs("p", { className: "text-base font-bold text-stone-800", children: ["\u2B50 ", Number(place.avg_rating).toFixed(1)] }), _jsx("p", { className: "text-xs text-stone-500", children: "Citizen rating" })] })), place.crowd_now !== undefined && (_jsxs("div", { className: "bg-stone-50 rounded-xl p-2", children: [_jsx("p", { className: "text-xs text-stone-500 mb-1", children: "Live crowd" }), _jsx(CrowdMeter, { value: place.crowd_now })] }))] }), place.best_times?.length > 0 && (_jsxs("p", { className: "text-xs text-stone-500 mb-1", children: ["\uD83D\uDD50 Best: ", place.best_times.join(' · ')] })), place.asi_protected && (_jsx("p", { className: "text-xs text-blue-600", children: "\uD83C\uDFDB\uFE0F ASI Protected Monument" }))] }), _jsx("div", { className: "p-4 border-t border-stone-100 flex-shrink-0", children: _jsx("button", { onClick: (e) => { e.stopPropagation(); onStartJourney(place); }, className: "btn-saffron w-full text-sm py-2.5", children: "Start Journey Here \u2192" }) })] })] }) }));
}
export default function Discover() {
    const navigate = useNavigate();
    const [places, setPlaces] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stateFilter, setStateFilter] = useState('All');
    const [emotionFilter, setEmotionFilter] = useState('All');
    useEffect(() => {
        const params = {};
        if (stateFilter !== 'All')
            params.state = stateFilter;
        if (emotionFilter !== 'All')
            params.emotion = emotionFilter;
        setLoading(true);
        placesApi.list(params).then(({ data }) => {
            setPlaces(data);
            setLoading(false);
        });
    }, [stateFilter, emotionFilter]);
    const handleStartJourney = (place) => {
        navigate('/onboarding', { state: { suggestedState: place.state } });
    };
    return (_jsxs("div", { className: "min-h-screen bg-stone-50", children: [_jsxs("header", { className: "bg-white border-b border-stone-100 sticky top-0 z-10 px-4 py-4", children: [_jsxs("div", { className: "max-w-6xl mx-auto flex items-center justify-between mb-4", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("button", { onClick: () => navigate('/'), className: "text-stone-400 hover:text-stone-700 p-1", children: "\u2190" }), _jsxs("div", { children: [_jsx("h1", { className: "font-bold text-stone-800", children: "Discover India" }), _jsx("p", { className: "text-xs text-stone-500", children: "Tap any card to explore \u00B7 Tap again to flip back" })] })] }), _jsxs("span", { className: "text-xs text-stone-400", children: [places.length, " places"] })] }), _jsxs("div", { className: "max-w-6xl mx-auto space-y-2", children: [_jsx("div", { className: "flex gap-2 overflow-x-auto pb-1 scrollbar-hide", children: STATES.map((s) => (_jsx("button", { onClick: () => setStateFilter(s), className: `px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all flex-shrink-0
                  ${stateFilter === s
                                        ? 'bg-saffron-600 text-white'
                                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`, children: s }, s))) }), _jsx("div", { className: "flex gap-2 overflow-x-auto pb-1 scrollbar-hide", children: EMOTIONS_FILTER.map((e) => (_jsx("button", { onClick: () => setEmotionFilter(e), className: `px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 capitalize
                  ${emotionFilter === e
                                        ? 'bg-stone-800 text-white'
                                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`, children: e }, e))) })] })] }), _jsxs("main", { className: "max-w-6xl mx-auto px-4 py-6", children: [loading ? (_jsx("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5", children: [...Array(6)].map((_, i) => (_jsx("div", { className: "h-[340px] bg-stone-200 rounded-3xl animate-pulse" }, i))) })) : (_jsx("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5", children: places.map((place) => (_jsx(DiscoveryCard, { place: place, onStartJourney: handleStartJourney }, place.id))) })), !loading && places.length === 0 && (_jsxs("div", { className: "text-center py-20", children: [_jsx("p", { className: "text-stone-500", children: "No places found for these filters." }), _jsx("button", { onClick: () => { setStateFilter('All'); setEmotionFilter('All'); }, className: "mt-3 text-saffron-600 text-sm underline", children: "Clear filters" })] }))] })] }));
}
