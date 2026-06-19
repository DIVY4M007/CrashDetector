import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { Navigation, Clock, Gauge, TrendingUp, MapPin, Star } from 'lucide-react';

export default function TripsPage() {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/trips').then(r => { setTrips(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 space-y-4"><div className="skeleton h-8 w-48" />{[...Array(5)].map((_, i) => <div key={i} className="skeleton h-24 rounded-3xl" />)}</div>;

  return (
    <div className="p-4 lg:p-8 space-y-6 fade-in" data-testid="trips-page">
      <h1 className="font-heading text-2xl lg:text-3xl font-bold tracking-tight">Trip History</h1>

      {/* Stats Summary */}
      {trips.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="glass-card p-4 text-center">
            <p className="text-2xl font-heading font-bold">{trips.length}</p>
            <p className="text-xs text-zinc-500">Total Trips</p>
          </div>
          <div className="glass-card p-4 text-center">
            <p className="text-2xl font-heading font-bold">{trips.reduce((s, t) => s + (t.distance_km || 0), 0).toFixed(0)}</p>
            <p className="text-xs text-zinc-500">Total km</p>
          </div>
          <div className="glass-card p-4 text-center">
            <p className="text-2xl font-heading font-bold">{(trips.reduce((s, t) => s + (t.avg_speed || 0), 0) / (trips.length || 1)).toFixed(0)}</p>
            <p className="text-xs text-zinc-500">Avg Speed</p>
          </div>
          <div className="glass-card p-4 text-center">
            <p className="text-2xl font-heading font-bold">{Math.round(trips.reduce((s, t) => s + (t.driving_score || 0), 0) / (trips.length || 1))}</p>
            <p className="text-xs text-zinc-500">Avg Score</p>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {trips.map(trip => (
          <div key={trip._id} className="glass-card p-5 hover:-translate-y-0.5 transition-all duration-200" data-testid={`trip-item-${trip._id}`}>
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 flex items-center justify-center">
                <Navigation className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{trip.distance_km || 0} km trip</p>
                <p className="text-xs text-zinc-500">
                  {trip.started_at ? new Date(trip.started_at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : 'Unknown date'}
                  {trip.duration_minutes ? ` \u00b7 ${Math.round(trip.duration_minutes)} min` : ''}
                </p>
              </div>
              <div className="text-right flex items-center gap-4">
                <div className="hidden sm:block">
                  <p className="text-xs text-zinc-500 flex items-center gap-1"><Gauge className="w-3 h-3" /> {trip.avg_speed || 0} avg</p>
                  <p className="text-xs text-zinc-500 flex items-center gap-1"><TrendingUp className="w-3 h-3" /> {trip.max_speed || 0} max</p>
                </div>
                {trip.driving_score && (
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold ${
                    trip.driving_score >= 80 ? 'bg-green-500/10 text-green-400' :
                    trip.driving_score >= 60 ? 'bg-orange-500/10 text-orange-400' : 'bg-red-500/10 text-red-400'
                  }`}>
                    {trip.driving_score}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {trips.length === 0 && (
          <div className="glass-card p-12 text-center">
            <Navigation className="w-12 h-12 mx-auto text-zinc-600 mb-4" />
            <h3 className="font-heading font-semibold text-lg mb-2">No Trips Yet</h3>
            <p className="text-sm text-zinc-500">Your trip history will appear here</p>
          </div>
        )}
      </div>
    </div>
  );
}
