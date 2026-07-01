import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Onboarding from './pages/Onboarding';
import ItineraryPage from './pages/Itinerary';
import Discover from './pages/Discover';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/discover" element={<Discover />} />
        <Route path="/itinerary/:trip_id" element={<ItineraryPage />} />
      </Routes>
    </BrowserRouter>
  );
}
