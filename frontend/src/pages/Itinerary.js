import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { itineraryApi } from '../api/client';
import SarthiMap from '../components/Map/SarthiMap';
const EMOTION_COLOR = {
    wonder: 'bg-purple-100 text-purple-700',
    joy: 'bg-yellow-100 text-yellow-700',
    calm: 'bg-blue-100 text-blue-700',
    festive: 'bg-orange-100 text-orange-700',
    reverence: 'bg-indigo-100 text-indigo-700',
    awe: 'bg-pink-100 text-pink-700',
};
export default function ItineraryPage() {
    const { trip_id } = useParams();
    const navigate = useNavigate();
    const [trip, setTrip] = useState(null);
    const [activeTab, setActiveTab] = useState('journey');
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        if (!trip_id)
            return;
        itineraryApi.get(trip_id).then(({ data }) => {
            setTrip(data);
            setLoading(false);
        });
    }, [trip_id]);
    if (loading) {
        return (_jsx("div", { className: "h-screen flex items-center justify-center bg-stone-50", children: _jsxs("div", { className: "text-center", children: [_jsx("div", { className: "w-16 h-16 border-4 border-saffron-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" }), _jsx("p", { className: "text-stone-600", children: "Sarthi is crafting your journey..." })] }) }));
    }
    if (!trip)
        return _jsx("div", { className: "h-screen flex items-center justify-center", children: "Trip not found" });
    const mapPlaces = (trip.stops || []).map((s) => ({
        id: s.id || '',
        name: s.place_name,
        state: trip.state,
        lat: s.place_lat,
        lng: s.place_lng,
        category: '',
        description: '',
        unique_fact: '',
        emotions: [],
        best_times: [],
        group_types: [],
        accessibility: false,
        eco_zone: false,
    }));
    const dayGroups = {};
    (trip.stops || []).forEach((s) => {
        if (!dayGroups[s.day])
            dayGroups[s.day] = [];
        dayGroups[s.day].push(s);
    });
    return (_jsxs("div", { className: "min-h-screen bg-stone-50", children: [_jsxs("header", { className: "bg-white border-b border-stone-100 px-4 py-4 sticky top-0 z-10", children: [_jsxs("div", { className: "flex items-center gap-3 mb-3", children: [_jsx("button", { onClick: () => navigate('/'), className: "text-stone-500 p-1", children: "\u2190" }), _jsxs("div", { children: [_jsx("h1", { className: "font-bold text-stone-800 text-sm", children: trip.title }), _jsx("p", { className: "text-xs text-stone-500", children: trip.state })] }), trip.eco_compliant && (_jsx("span", { className: "ml-auto text-xs bg-green-100 text-green-700 px-3 py-1 rounded-full font-medium", children: "\uD83C\uDF3F Eco certified" }))] }), _jsx("div", { className: "flex gap-1 bg-stone-100 rounded-xl p-1", children: ['journey', 'map', 'places'].map((tab) => (_jsx("button", { onClick: () => setActiveTab(tab), className: `flex-1 py-2 rounded-lg text-xs font-medium transition-all capitalize
                ${activeTab === tab ? 'bg-white text-saffron-700 shadow-sm' : 'text-stone-500'}`, children: tab === 'journey' ? '📖 Journey' : tab === 'map' ? '🗺️ Map' : '📍 Places' }, tab))) })] }), _jsxs("div", { className: "max-w-2xl mx-auto", children: [_jsxs("div", { className: "mx-4 mt-4 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-4", children: [_jsx("div", { className: "w-12 h-12 rounded-full bg-gradient-to-br from-saffron-500 to-orange-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0", children: trip.officer_name?.[0] }), _jsxs("div", { className: "flex-1", children: [_jsx("p", { className: "font-semibold text-stone-800", children: trip.officer_name }), _jsxs("p", { className: "text-xs text-stone-500", children: ["Verified Officer \u00B7 ", trip.officer_languages?.join(', '), " \u00B7 \u2B50 ", trip.officer_rating] })] }), _jsx("a", { href: `tel:${trip.officer_phone}`, className: "text-xs bg-saffron-600 text-white px-4 py-2 rounded-xl font-medium", children: "Call Ji" })] }), trip.emotion_map?.length > 0 && (_jsx("div", { className: "flex gap-2 px-4 mt-3", children: trip.emotion_map.map((e) => (_jsx("span", { className: `emotion-tag ${EMOTION_COLOR[e] || 'bg-stone-100 text-stone-600'}`, children: e }, e))) })), _jsxs("div", { className: "p-4", children: [activeTab === 'journey' && (_jsxs("div", { children: [_jsxs("div", { className: "card", children: [_jsxs("h2", { className: "font-semibold text-stone-800 mb-4 flex items-center gap-2", children: [_jsx("span", { className: "text-saffron-600", children: "\uD83D\uDCD6" }), " Your Journey Narrative"] }), _jsx("div", { className: "prose prose-stone prose-sm max-w-none", children: (trip.narrative || '').split('\n\n').map((para, i) => (_jsx("p", { className: "text-stone-700 leading-relaxed mb-3 text-sm", children: para }, i))) })] }), Object.entries(dayGroups).map(([day, stops]) => (_jsxs("div", { className: "mt-4 card", children: [_jsxs("h3", { className: "font-semibold text-stone-700 mb-3 text-sm", children: ["Day ", day] }), _jsx("div", { className: "space-y-3", children: stops.map((stop, i) => (_jsxs("div", { className: "flex gap-3", children: [_jsxs("div", { className: "flex flex-col items-center", children: [_jsx("div", { className: "w-7 h-7 rounded-full bg-saffron-100 text-saffron-700 text-xs font-bold flex items-center justify-center flex-shrink-0", children: i + 1 }), i < stops.length - 1 && _jsx("div", { className: "w-0.5 h-full bg-stone-200 mt-1" })] }), _jsxs("div", { className: "pb-3 flex-1", children: [_jsx("p", { className: "font-medium text-stone-800 text-sm", children: stop.place_name }), _jsx("p", { className: "text-xs text-stone-500", children: stop.time_slot })] })] }, i))) })] }, day)))] })), activeTab === 'map' && (_jsx("div", { className: "h-[500px] rounded-2xl overflow-hidden", children: _jsx(SarthiMap, { places: mapPlaces }) })), activeTab === 'places' && (_jsx("div", { className: "space-y-3", children: (trip.stops || []).map((stop, i) => (_jsxs("div", { className: "card flex gap-4", children: [_jsx("div", { className: "w-10 h-10 rounded-xl bg-saffron-100 flex items-center justify-center text-saffron-700 font-bold text-lg flex-shrink-0", children: i + 1 }), _jsxs("div", { children: [_jsx("p", { className: "font-semibold text-stone-800 text-sm", children: stop.place_name }), _jsxs("p", { className: "text-xs text-stone-500", children: ["Day ", stop.day, " \u00B7 ", stop.time_slot] })] })] }, i))) }))] })] })] }));
}
