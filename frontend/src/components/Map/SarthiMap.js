import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from '@react-google-maps/api';
const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const CATEGORY_ICONS = {
    fort: '🏰',
    temple: '🛕',
    nature: '🌿',
    heritage: '🏛️',
    ritual: '🪔',
    art: '🎭',
    palace: '👑',
};
export default function SarthiMap({ places, center }) {
    const [selected, setSelected] = React.useState(null);
    const { isLoaded } = useJsApiLoader({
        googleMapsApiKey: MAPS_API_KEY,
    });
    const mapCenter = center || (places[0] ? { lat: places[0].lat, lng: places[0].lng } : { lat: 20.5937, lng: 78.9629 });
    if (!isLoaded) {
        return (_jsx("div", { className: "w-full h-full flex items-center justify-center bg-stone-100 rounded-2xl", children: _jsx("p", { className: "text-stone-500 text-sm", children: "Loading map..." }) }));
    }
    return (_jsxs(GoogleMap, { mapContainerClassName: "w-full h-full rounded-2xl overflow-hidden", center: mapCenter, zoom: places.length === 1 ? 12 : 6, options: {
            mapTypeControl: false,
            streetViewControl: false,
            styles: [
                { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
            ],
        }, children: [places.map((place, idx) => (_jsx(Marker, { position: { lat: place.lat, lng: place.lng }, label: {
                    text: `${idx + 1}`,
                    color: 'white',
                    fontWeight: 'bold',
                    fontSize: '12px',
                }, onClick: () => setSelected(place) }, place.id))), selected && (_jsx(InfoWindow, { position: { lat: selected.lat, lng: selected.lng }, onCloseClick: () => setSelected(null), children: _jsxs("div", { className: "p-2 max-w-[200px]", children: [_jsxs("p", { className: "font-semibold text-sm text-stone-800", children: [CATEGORY_ICONS[selected.category] || '📍', " ", selected.name] }), _jsx("p", { className: "text-xs text-stone-500 mt-1", children: selected.state }), selected.crowd_now !== undefined && (_jsxs("div", { className: "mt-2", children: [_jsxs("div", { className: "flex justify-between text-xs mb-1", children: [_jsx("span", { className: "text-stone-500", children: "Crowd now" }), _jsx("span", { className: selected.crowd_now < 40 ? 'text-green-600' : selected.crowd_now < 70 ? 'text-yellow-600' : 'text-red-600', children: selected.crowd_now < 40 ? 'Low' : selected.crowd_now < 70 ? 'Moderate' : 'High' })] }), _jsx("div", { className: "h-1.5 bg-stone-200 rounded-full", children: _jsx("div", { className: `h-full rounded-full ${selected.crowd_now < 40 ? 'bg-green-500' : selected.crowd_now < 70 ? 'bg-yellow-500' : 'bg-red-500'}`, style: { width: `${selected.crowd_now}%` } }) })] })), selected.emotions.length > 0 && (_jsx("p", { className: "text-xs text-stone-500 mt-2", children: selected.emotions.join(' · ') }))] }) }))] }));
}
