import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { Shield, Activity, TrendingUp, AlertTriangle, Clock, MapPin, ChevronRight, X } from 'lucide-react';

const severityColors = {
  minor: { bg: 'bg-yellow-500/10', text: 'text-yellow-400', label: 'Minor' },
  moderate: { bg: 'bg-orange-500/10', text: 'text-orange-400', label: 'Moderate' },
  severe: { bg: 'bg-red-500/10', text: 'text-red-400', label: 'Severe' },
  critical: { bg: 'bg-red-700/10', text: 'text-red-500', label: 'Critical' },
};

export default function CrashesPage() {
  const [crashes, setCrashes] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/crashes').then(r => { setCrashes(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 space-y-4"><div className="skeleton h-8 w-48" />{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-28 rounded-3xl" />)}</div>;

  return (
    <div className="p-4 lg:p-8 space-y-6 fade-in" data-testid="crashes-page">
      <h1 className="font-heading text-2xl lg:text-3xl font-bold tracking-tight">Crash History</h1>

      {crashes.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Shield className="w-12 h-12 mx-auto text-green-500 mb-4" />
          <h3 className="font-heading font-semibold text-lg mb-2">All Clear</h3>
          <p className="text-sm text-zinc-500">No crash events recorded. Your vehicles are safe.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {crashes.map(crash => {
            const sev = severityColors[crash.severity] || severityColors.minor;
            return (
              <button key={crash._id} onClick={() => setSelected(crash)} data-testid={`crash-${crash._id}`}
                className="w-full glass-card p-5 flex items-center gap-4 text-left hover:-translate-y-0.5 transition-all duration-200 group">
                <div className={`w-12 h-12 rounded-2xl ${sev.bg} flex items-center justify-center`}>
                  <AlertTriangle className={`w-6 h-6 ${sev.text}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${sev.bg} ${sev.text}`}>{sev.label}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      crash.status === 'resolved' ? 'bg-green-500/10 text-green-400' :
                      crash.status === 'cancelled' ? 'bg-zinc-500/10 text-zinc-400' : 'bg-red-500/10 text-red-400'
                    }`}>{crash.status}</span>
                  </div>
                  <p className="text-sm font-medium">Impact: {crash.impact_force}g &middot; Speed: {crash.vehicle_speed} km/h</p>
                  <p className="text-xs text-zinc-500 mt-0.5">AI Confidence: {(crash.ai_confidence * 100).toFixed(0)}% &middot; Injury Risk: {(crash.injury_probability * 100).toFixed(0)}%</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-zinc-500">{new Date(crash.created_at).toLocaleDateString()}</p>
                  <ChevronRight className="w-4 h-4 text-zinc-600 mt-1 ml-auto group-hover:text-zinc-400" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Crash Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" data-testid="crash-detail-modal">
          <div className="absolute inset-0 bg-black/60" onClick={() => setSelected(null)} />
          <div className="relative glass-card p-6 w-full max-w-lg slide-up bg-cg-surface max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-heading font-semibold text-lg">Crash Details</h3>
              <button onClick={() => setSelected(null)} className="p-1 rounded-lg hover:bg-white/5"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-white/5 rounded-2xl p-4 text-center">
                <Activity className="w-5 h-5 mx-auto text-red-400 mb-2" />
                <p className="text-2xl font-heading font-bold">{selected.impact_force}g</p>
                <p className="text-xs text-zinc-500">Impact Force</p>
              </div>
              <div className="bg-white/5 rounded-2xl p-4 text-center">
                <TrendingUp className="w-5 h-5 mx-auto text-blue-400 mb-2" />
                <p className="text-2xl font-heading font-bold">{selected.vehicle_speed}</p>
                <p className="text-xs text-zinc-500">Speed (km/h)</p>
              </div>
              <div className="bg-white/5 rounded-2xl p-4 text-center">
                <Shield className="w-5 h-5 mx-auto text-purple-400 mb-2" />
                <p className="text-2xl font-heading font-bold">{(selected.ai_confidence * 100).toFixed(0)}%</p>
                <p className="text-xs text-zinc-500">AI Confidence</p>
              </div>
              <div className="bg-white/5 rounded-2xl p-4 text-center">
                <AlertTriangle className="w-5 h-5 mx-auto text-orange-400 mb-2" />
                <p className="text-2xl font-heading font-bold">{(selected.injury_probability * 100).toFixed(0)}%</p>
                <p className="text-xs text-zinc-500">Injury Risk</p>
              </div>
            </div>
            <div className="space-y-3 mb-6">
              <div className="flex items-center gap-3 text-sm">
                <MapPin className="w-4 h-4 text-zinc-500" />
                <span>Location: {selected.latitude?.toFixed(4)}, {selected.longitude?.toFixed(4)}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Clock className="w-4 h-4 text-zinc-500" />
                <span>Date: {new Date(selected.created_at).toLocaleString()}</span>
              </div>
            </div>
            {selected.timeline && selected.timeline.length > 0 && (
              <div>
                <p className="text-xs text-zinc-500 uppercase tracking-wider font-medium mb-3">Timeline</p>
                <div className="space-y-2">
                  {selected.timeline.map((ev, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm">
                      <div className="w-2 h-2 rounded-full bg-cg-primary" />
                      <span className="capitalize">{ev.event?.replace(/_/g, ' ')}</span>
                      <span className="ml-auto text-xs text-zinc-500">{new Date(ev.timestamp).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
