import React, { useState, useEffect, useRef } from 'react';
import api from '../utils/api';
import { MapPin, Navigation, Gauge, Clock, Maximize2, Locate, Layers } from 'lucide-react';

export default function TrackingPage() {
  const [vehicles, setVehicles] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersRef = useRef({});

  useEffect(() => {
    api.get('/api/vehicles').then(r => {
      setVehicles(r.data);
      if (r.data.length > 0) setSelected(r.data[0]);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;
    const L = window.L;
    if (!L) return;

    const map = L.map(mapRef.current, {
      center: [37.7749, -122.4194],
      zoom: 13,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);
    mapInstance.current = map;

    return () => { map.remove(); mapInstance.current = null; };
  }, [loading]);

  useEffect(() => {
    if (!mapInstance.current || !vehicles.length) return;
    const L = window.L;
    if (!L) return;

    // Clear old markers
    Object.values(markersRef.current).forEach(m => m.remove());
    markersRef.current = {};

    vehicles.forEach(v => {
      if (v.latitude && v.longitude) {
        const icon = L.divIcon({
          className: 'custom-marker',
          html: `<div style="width:36px;height:36px;background:${v._id === selected?._id ? '#007AFF' : '#34C759'};border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 0 20px ${v._id === selected?._id ? 'rgba(0,122,255,0.5)' : 'rgba(52,199,89,0.5)'};border:3px solid rgba(255,255,255,0.2)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-2-2.2-3.3C12.9 5.5 12 5 11 5H5c-1 0-2 .5-2.6 1.3L.5 10H2c.6 0 1 .4 1 1v5c0 .6.4 1 1 1h1"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg></div>`,
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        });
        const marker = L.marker([v.latitude, v.longitude], { icon }).addTo(mapInstance.current);
        marker.bindPopup(`<div style="font-family:Outfit;color:#0A0A0A;padding:4px"><b>${v.make} ${v.model}</b><br/><span style="font-size:12px">${v.plate_number}</span></div>`);
        markersRef.current[v._id] = marker;
      }
    });

    if (selected?.latitude && selected?.longitude) {
      mapInstance.current.flyTo([selected.latitude, selected.longitude], 15, { duration: 1 });
    }
  }, [vehicles, selected]);

  // Polling for location updates
  useEffect(() => {
    const interval = setInterval(() => {
      api.get('/api/vehicles').then(r => setVehicles(r.data)).catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const centerOnVehicle = () => {
    if (selected?.latitude && selected?.longitude && mapInstance.current) {
      mapInstance.current.flyTo([selected.latitude, selected.longitude], 16, { duration: 0.8 });
    }
  };

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-[60vh] rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col fade-in" data-testid="tracking-page">
      {/* Map */}
      <div className="relative flex-1 min-h-[400px]">
        <div ref={mapRef} className="absolute inset-0" style={{ zIndex: 1 }} />

        {/* Map Controls */}
        <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
          <button onClick={centerOnVehicle} data-testid="center-vehicle-btn"
            className="w-10 h-10 rounded-2xl bg-cg-surface/90 backdrop-blur-xl border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all">
            <Locate className="w-5 h-5" />
          </button>
        </div>

        {/* Vehicle Selector */}
        {vehicles.length > 1 && (
          <div className="absolute top-4 left-4 z-10 flex gap-2">
            {vehicles.map(v => (
              <button key={v._id} onClick={() => setSelected(v)} data-testid={`select-vehicle-${v._id}`}
                className={`px-4 py-2 rounded-2xl text-xs font-medium backdrop-blur-xl border transition-all ${
                  selected?._id === v._id
                    ? 'bg-cg-primary/20 border-cg-primary/40 text-cg-primary'
                    : 'bg-cg-surface/80 border-white/10 text-zinc-400 hover:text-white'
                }`}>
                {v.make} {v.model}
              </button>
            ))}
          </div>
        )}

        {/* Vehicle Info Overlay */}
        {selected && (
          <div className="absolute bottom-4 left-4 right-4 z-10" data-testid="vehicle-info-overlay">
            <div className="glass-card p-5 bg-cg-surface/90">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-heading font-bold text-lg">{selected.make} {selected.model}</h3>
                  <p className="text-xs text-zinc-500">{selected.plate_number} &middot; {selected.color}</p>
                </div>
                <div className="px-3 py-1 rounded-full bg-green-500/10 text-green-400 text-xs font-medium">
                  {selected.device?.status === 'online' ? 'Online' : 'Offline'}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-3">
                <div className="text-center">
                  <Gauge className="w-4 h-4 mx-auto text-zinc-500 mb-1" />
                  <p className="text-sm font-semibold">{selected.speed || 0}</p>
                  <p className="text-[10px] text-zinc-600">km/h</p>
                </div>
                <div className="text-center">
                  <Navigation className="w-4 h-4 mx-auto text-zinc-500 mb-1" />
                  <p className="text-sm font-semibold">{selected.heading || 0}°</p>
                  <p className="text-[10px] text-zinc-600">Heading</p>
                </div>
                <div className="text-center">
                  <MapPin className="w-4 h-4 mx-auto text-zinc-500 mb-1" />
                  <p className="text-sm font-semibold">{selected.latitude?.toFixed(4)}</p>
                  <p className="text-[10px] text-zinc-600">Latitude</p>
                </div>
                <div className="text-center">
                  <Clock className="w-4 h-4 mx-auto text-zinc-500 mb-1" />
                  <p className="text-sm font-semibold">{selected.last_seen ? new Date(selected.last_seen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--'}</p>
                  <p className="text-[10px] text-zinc-600">Last Seen</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
