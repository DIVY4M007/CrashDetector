import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { FileText, Shield, Clock, DollarSign, Plus, ChevronRight, X, AlertTriangle } from 'lucide-react';

export default function InsurancePage() {
  const [policies, setPolicies] = useState([]);
  const [claims, setClaims] = useState([]);
  const [tab, setTab] = useState('policies');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/api/insurance/policies'),
      api.get('/api/insurance/claims')
    ]).then(([p, c]) => {
      setPolicies(p.data);
      setClaims(c.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 space-y-4"><div className="skeleton h-8 w-48" />{[...Array(2)].map((_, i) => <div key={i} className="skeleton h-32 rounded-3xl" />)}</div>;

  return (
    <div className="p-4 lg:p-8 space-y-6 fade-in" data-testid="insurance-page">
      <h1 className="font-heading text-2xl lg:text-3xl font-bold tracking-tight">Insurance</h1>

      {/* Tab Switcher */}
      <div className="flex gap-2 p-1 bg-white/5 rounded-2xl w-fit">
        <button onClick={() => setTab('policies')} data-testid="tab-policies"
          className={`px-5 py-2 rounded-xl text-sm font-medium transition-all ${tab === 'policies' ? 'bg-cg-primary text-white' : 'text-zinc-400 hover:text-white'}`}>
          Policies
        </button>
        <button onClick={() => setTab('claims')} data-testid="tab-claims"
          className={`px-5 py-2 rounded-xl text-sm font-medium transition-all ${tab === 'claims' ? 'bg-cg-primary text-white' : 'text-zinc-400 hover:text-white'}`}>
          Claims
        </button>
      </div>

      {tab === 'policies' && (
        <div className="space-y-3">
          {policies.map(p => (
            <div key={p._id} className="glass-card p-6" data-testid={`policy-${p._id}`}>
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-blue-500/10 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <h3 className="font-heading font-semibold">{p.provider}</h3>
                    <p className="text-xs text-zinc-500">Policy: {p.policy_number}</p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  p.status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-zinc-500/10 text-zinc-400'
                }`}>{p.status}</span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-zinc-500">Coverage</p>
                  <p className="font-medium">{p.coverage_type}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Premium</p>
                  <p className="font-medium">${p.premium_amount}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Valid Until</p>
                  <p className="font-medium">{p.end_date}</p>
                </div>
              </div>
            </div>
          ))}
          {policies.length === 0 && (
            <div className="glass-card p-12 text-center">
              <FileText className="w-12 h-12 mx-auto text-zinc-600 mb-4" />
              <h3 className="font-heading font-semibold text-lg mb-2">No Policies</h3>
              <p className="text-sm text-zinc-500">Your insurance policies will appear here</p>
            </div>
          )}
        </div>
      )}

      {tab === 'claims' && (
        <div className="space-y-3">
          {claims.map(c => (
            <div key={c._id} className="glass-card p-6" data-testid={`claim-${c._id}`}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-11 h-11 rounded-2xl bg-orange-500/10 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-orange-400" />
                </div>
                <div>
                  <h3 className="font-heading font-semibold text-sm">Claim</h3>
                  <p className="text-xs text-zinc-500">{c.description}</p>
                </div>
                <span className={`ml-auto px-3 py-1 rounded-full text-xs font-medium ${
                  c.status === 'submitted' ? 'bg-blue-500/10 text-blue-400' :
                  c.status === 'approved' ? 'bg-green-500/10 text-green-400' : 'bg-zinc-500/10 text-zinc-400'
                }`}>{c.status}</span>
              </div>
              {c.timeline && (
                <div className="space-y-1">
                  {c.timeline.map((ev, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-zinc-500">
                      <div className="w-1.5 h-1.5 rounded-full bg-cg-primary" />
                      <span className="capitalize">{ev.event?.replace(/_/g, ' ')}</span>
                      <span className="ml-auto">{new Date(ev.timestamp).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {claims.length === 0 && (
            <div className="glass-card p-12 text-center">
              <FileText className="w-12 h-12 mx-auto text-zinc-600 mb-4" />
              <h3 className="font-heading font-semibold text-lg mb-2">No Claims</h3>
              <p className="text-sm text-zinc-500">Insurance claims will appear here</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
