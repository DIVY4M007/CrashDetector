import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { AlertTriangle, Phone, MapPin, Clock, Building2, Shield, X, Send, ChevronRight, Activity } from 'lucide-react';

export default function EmergencyPage() {
  const [contacts, setContacts] = useState([]);
  const [activeSOSData, setActiveSOSData] = useState(null);
  const [showAddContact, setShowAddContact] = useState(false);
  const [sosTriggered, setSosTriggered] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', relationship: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/api/emergency/contacts'),
      api.get('/api/emergency/sos/active')
    ]).then(([c, s]) => {
      setContacts(c.data);
      if (s.data) setActiveSOSData(s.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const triggerSOS = () => {
    setCountdown(5);
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      api.post('/api/emergency/sos', {
        latitude: 37.7749,
        longitude: -122.4194,
        message: 'Emergency SOS triggered from app'
      }).then(r => {
        setActiveSOSData(r.data);
        setSosTriggered(true);
        setCountdown(null);
      }).catch(() => setCountdown(null));
      return;
    }
    const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const cancelCountdown = () => setCountdown(null);

  const resolveSOSHandler = async () => {
    if (activeSOSData?._id) {
      await api.put(`/api/emergency/sos/${activeSOSData._id}/resolve`);
      setActiveSOSData(null);
      setSosTriggered(false);
    }
  };

  const addContact = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/api/emergency/contacts', form);
    setContacts([...contacts, data]);
    setForm({ name: '', phone: '', relationship: '' });
    setShowAddContact(false);
  };

  const deleteContact = async (id) => {
    await api.delete(`/api/emergency/contacts/${id}`);
    setContacts(contacts.filter(c => c._id !== id));
  };

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-48 rounded-3xl" />
        <div className="skeleton h-32 rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8 space-y-6 fade-in" data-testid="emergency-page">
      <h1 className="font-heading text-2xl lg:text-3xl font-bold tracking-tight">Emergency Center</h1>

      {/* Active SOS */}
      {activeSOSData && (
        <div className="bg-cg-danger/10 border border-cg-danger/30 rounded-3xl p-6 slide-up" data-testid="active-sos-banner">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-cg-danger/20 flex items-center justify-center animate-pulse">
              <Activity className="w-5 h-5 text-cg-danger" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-cg-danger">SOS Active</h3>
              <p className="text-xs text-zinc-400">Emergency services notified</p>
            </div>
            <button onClick={resolveSOSHandler} data-testid="resolve-sos-btn"
              className="ml-auto px-4 py-2 rounded-xl bg-white/10 text-sm font-medium hover:bg-white/20 transition-all">
              Resolve
            </button>
          </div>
          {activeSOSData.nearby_hospitals && (
            <div className="space-y-2">
              <p className="text-xs text-zinc-500 uppercase tracking-wider font-medium">Nearby Hospitals</p>
              {activeSOSData.nearby_hospitals.map((h, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/5">
                  <Building2 className="w-4 h-4 text-cg-primary" />
                  <span className="text-sm flex-1">{h.name}</span>
                  <span className="text-xs text-zinc-500">{h.distance_km} km &middot; {h.eta_minutes} min</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SOS Button */}
      {!activeSOSData && (
        <div className="flex flex-col items-center py-8" data-testid="sos-section">
          {countdown !== null ? (
            <div className="text-center">
              <div className="relative w-40 h-40 mx-auto mb-4">
                <div className="absolute inset-0 rounded-full bg-cg-danger/20 animate-ping" />
                <div className="relative w-full h-full rounded-full bg-cg-danger flex items-center justify-center">
                  <span className="font-heading text-5xl font-bold text-white">{countdown}</span>
                </div>
              </div>
              <p className="text-sm text-zinc-400 mb-4">Sending SOS in {countdown} seconds...</p>
              <button onClick={cancelCountdown} data-testid="cancel-sos-btn"
                className="px-6 py-3 rounded-2xl bg-white/10 text-sm font-medium hover:bg-white/20 transition-all">
                Cancel
              </button>
            </div>
          ) : (
            <>
              <button onClick={triggerSOS} data-testid="trigger-sos-btn"
                className="w-36 h-36 rounded-full bg-cg-danger flex items-center justify-center shadow-[0_0_60px_rgba(255,59,48,0.3)] hover:shadow-[0_0_80px_rgba(255,59,48,0.5)] active:scale-95 transition-all duration-200 group">
                <div className="text-center">
                  <AlertTriangle className="w-10 h-10 text-white mx-auto mb-1 group-hover:scale-110 transition-transform" />
                  <span className="text-white font-heading font-bold text-lg">SOS</span>
                </div>
              </button>
              <p className="text-sm text-zinc-500 mt-4">Press to trigger emergency alert</p>
            </>
          )}
        </div>
      )}

      {/* Emergency Contacts */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-lg font-semibold">Emergency Contacts</h2>
          <button onClick={() => setShowAddContact(true)} data-testid="add-contact-btn"
            className="px-4 py-2 rounded-xl bg-cg-primary/10 text-cg-primary text-sm font-medium hover:bg-cg-primary/20 transition-all">
            Add Contact
          </button>
        </div>
        <div className="space-y-2">
          {contacts.map(c => (
            <div key={c._id} className="glass-card px-5 py-4 flex items-center gap-4" data-testid={`contact-${c._id}`}>
              <div className="w-10 h-10 rounded-full bg-cg-primary/10 flex items-center justify-center text-sm font-bold text-cg-primary">
                {c.name[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{c.name}</p>
                <p className="text-xs text-zinc-500">{c.relationship} &middot; {c.phone}</p>
              </div>
              {c.is_primary && <span className="px-2 py-0.5 rounded-full bg-cg-primary/10 text-cg-primary text-[10px] font-medium">Primary</span>}
              <button onClick={() => deleteContact(c._id)} className="p-2 rounded-xl hover:bg-white/5 text-zinc-500 hover:text-cg-danger transition-all">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
          {contacts.length === 0 && (
            <div className="glass-card p-8 text-center">
              <Phone className="w-8 h-8 mx-auto text-zinc-600 mb-2" />
              <p className="text-sm text-zinc-500">No emergency contacts yet</p>
            </div>
          )}
        </div>
      </div>

      {/* Add Contact Modal */}
      {showAddContact && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" data-testid="add-contact-modal">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowAddContact(false)} />
          <form onSubmit={addContact} className="relative glass-card p-6 w-full max-w-md space-y-4 slide-up bg-cg-surface">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-heading font-semibold text-lg">Add Emergency Contact</h3>
              <button type="button" onClick={() => setShowAddContact(false)} className="p-1 rounded-lg hover:bg-white/5"><X className="w-5 h-5" /></button>
            </div>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} data-testid="contact-name-input"
              placeholder="Full Name" required
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all placeholder:text-zinc-600" />
            <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} data-testid="contact-phone-input"
              placeholder="Phone Number" required
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all placeholder:text-zinc-600" />
            <select value={form.relationship} onChange={e => setForm({ ...form, relationship: e.target.value })} data-testid="contact-relationship-select"
              required className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all text-zinc-400">
              <option value="">Select Relationship</option>
              <option value="Spouse">Spouse</option>
              <option value="Parent">Parent</option>
              <option value="Sibling">Sibling</option>
              <option value="Child">Child</option>
              <option value="Friend">Friend</option>
              <option value="Other">Other</option>
            </select>
            <button type="submit" data-testid="save-contact-btn"
              className="w-full bg-cg-primary hover:bg-blue-600 text-white font-semibold py-3 rounded-2xl transition-all active:scale-[0.98]">
              Save Contact
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
