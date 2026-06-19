import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { Users, Plus, MapPin, Shield, Trash2, X, Clock, Mail } from 'lucide-react';

export default function FamilyPage() {
  const [members, setMembers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [showInvite, setShowInvite] = useState(false);
  const [form, setForm] = useState({ email: '', vehicle_id: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/api/family'),
      api.get('/api/vehicles')
    ]).then(([m, v]) => {
      setMembers(m.data);
      setVehicles(v.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const inviteMember = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/api/family/invite', form);
    setMembers([...members, data]);
    setForm({ email: '', vehicle_id: '' });
    setShowInvite(false);
  };

  const removeMember = async (id) => {
    await api.delete(`/api/family/${id}`);
    setMembers(members.filter(m => m._id !== id));
  };

  if (loading) return <div className="p-6 space-y-4"><div className="skeleton h-8 w-48" />{[...Array(2)].map((_, i) => <div key={i} className="skeleton h-24 rounded-3xl" />)}</div>;

  return (
    <div className="p-4 lg:p-8 space-y-6 fade-in" data-testid="family-page">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl lg:text-3xl font-bold tracking-tight">Family Monitoring</h1>
        <button onClick={() => setShowInvite(true)} data-testid="invite-family-btn"
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-cg-primary text-white text-sm font-medium hover:bg-blue-600 transition-all active:scale-[0.98]">
          <Plus className="w-4 h-4" /> Invite
        </button>
      </div>

      <div className="space-y-3">
        {members.map(m => (
          <div key={m._id} className="glass-card p-5 flex items-center gap-4 group" data-testid={`family-member-${m._id}`}>
            <div className="w-11 h-11 rounded-full bg-purple-500/10 flex items-center justify-center text-sm font-bold text-purple-400">
              {m.member_name?.[0]?.toUpperCase() || '?'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{m.member_name || m.member_email}</p>
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <Mail className="w-3 h-3" /> {m.member_email}
                <span className={`px-2 py-0.5 rounded-full ${
                  m.status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-amber-500/10 text-amber-400'
                }`}>{m.status}</span>
              </div>
            </div>
            <button onClick={() => removeMember(m._id)}
              className="p-2 rounded-xl hover:bg-white/5 text-zinc-600 hover:text-cg-danger transition-all opacity-0 group-hover:opacity-100">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        {members.length === 0 && (
          <div className="glass-card p-12 text-center">
            <Users className="w-12 h-12 mx-auto text-zinc-600 mb-4" />
            <h3 className="font-heading font-semibold text-lg mb-2">No Family Members</h3>
            <p className="text-sm text-zinc-500 mb-4">Invite family members to share vehicle tracking</p>
            <button onClick={() => setShowInvite(true)} className="px-6 py-3 rounded-2xl bg-cg-primary text-white text-sm font-medium">Invite Family</button>
          </div>
        )}
      </div>

      {showInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" data-testid="invite-family-modal">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowInvite(false)} />
          <form onSubmit={inviteMember} className="relative glass-card p-6 w-full max-w-md space-y-4 slide-up bg-cg-surface">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-heading font-semibold text-lg">Invite Family Member</h3>
              <button type="button" onClick={() => setShowInvite(false)} className="p-1 rounded-lg hover:bg-white/5"><X className="w-5 h-5" /></button>
            </div>
            <input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} data-testid="family-email-input"
              placeholder="Email address" required type="email"
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all placeholder:text-zinc-600" />
            <select value={form.vehicle_id} onChange={e => setForm({ ...form, vehicle_id: e.target.value })} data-testid="family-vehicle-select"
              required className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all text-zinc-400">
              <option value="">Select Vehicle to Share</option>
              {vehicles.map(v => <option key={v._id} value={v._id}>{v.make} {v.model} ({v.plate_number})</option>)}
            </select>
            <button type="submit" data-testid="send-invite-btn"
              className="w-full bg-cg-primary hover:bg-blue-600 text-white font-semibold py-3 rounded-2xl transition-all active:scale-[0.98]">
              Send Invite
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
