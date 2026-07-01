import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Onboarding from './pages/Onboarding';
import ItineraryPage from './pages/Itinerary';
import Discover from './pages/Discover';
export default function App() {
    return (_jsx(BrowserRouter, { children: _jsxs(Routes, { children: [_jsx(Route, { path: "/", element: _jsx(Home, {}) }), _jsx(Route, { path: "/onboarding", element: _jsx(Onboarding, {}) }), _jsx(Route, { path: "/discover", element: _jsx(Discover, {}) }), _jsx(Route, { path: "/itinerary/:trip_id", element: _jsx(ItineraryPage, {}) })] }) }));
}
