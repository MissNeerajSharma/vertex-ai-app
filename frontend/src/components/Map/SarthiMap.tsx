import React from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from '@react-google-maps/api';
import { Place } from '../../api/client';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

const CATEGORY_ICONS: Record<string, string> = {
  fort: '🏰',
  temple: '🛕',
  nature: '🌿',
  heritage: '🏛️',
  ritual: '🪔',
  art: '🎭',
  palace: '👑',
};

interface Props {
  places: Place[];
  center?: { lat: number; lng: number };
}

export default function SarthiMap({ places, center }: Props) {
  const [selected, setSelected] = React.useState<Place | null>(null);

  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: MAPS_API_KEY,
  });

  const mapCenter = center || (places[0] ? { lat: places[0].lat, lng: places[0].lng } : { lat: 20.5937, lng: 78.9629 });

  if (!isLoaded) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-stone-100 rounded-2xl">
        <p className="text-stone-500 text-sm">Loading map...</p>
      </div>
    );
  }

  return (
    <GoogleMap
      mapContainerClassName="w-full h-full rounded-2xl overflow-hidden"
      center={mapCenter}
      zoom={places.length === 1 ? 12 : 6}
      options={{
        mapTypeControl: false,
        streetViewControl: false,
        styles: [
          { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
        ],
      }}
    >
      {places.map((place, idx) => (
        <Marker
          key={place.id}
          position={{ lat: place.lat, lng: place.lng }}
          label={{
            text: `${idx + 1}`,
            color: 'white',
            fontWeight: 'bold',
            fontSize: '12px',
          }}
          onClick={() => setSelected(place)}
        />
      ))}

      {selected && (
        <InfoWindow
          position={{ lat: selected.lat, lng: selected.lng }}
          onCloseClick={() => setSelected(null)}
        >
          <div className="p-2 max-w-[200px]">
            <p className="font-semibold text-sm text-stone-800">
              {CATEGORY_ICONS[selected.category] || '📍'} {selected.name}
            </p>
            <p className="text-xs text-stone-500 mt-1">{selected.state}</p>
            {selected.crowd_now !== undefined && (
              <div className="mt-2">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-stone-500">Crowd now</span>
                  <span className={selected.crowd_now < 40 ? 'text-green-600' : selected.crowd_now < 70 ? 'text-yellow-600' : 'text-red-600'}>
                    {selected.crowd_now < 40 ? 'Low' : selected.crowd_now < 70 ? 'Moderate' : 'High'}
                  </span>
                </div>
                <div className="h-1.5 bg-stone-200 rounded-full">
                  <div
                    className={`h-full rounded-full ${selected.crowd_now < 40 ? 'bg-green-500' : selected.crowd_now < 70 ? 'bg-yellow-500' : 'bg-red-500'}`}
                    style={{ width: `${selected.crowd_now}%` }}
                  />
                </div>
              </div>
            )}
            {selected.emotions.length > 0 && (
              <p className="text-xs text-stone-500 mt-2">{selected.emotions.join(' · ')}</p>
            )}
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
}
