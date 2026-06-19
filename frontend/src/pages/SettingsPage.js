import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { Settings as SettingsIcon, Moon, Globe, Bell, Shield, User, LogOut, ChevronRight, Phone, Mail, Save } from 'lucide-react';

export default function SettingsPage() {
  const { user, logout, checkAuth } = useAuth();
  const [settings, setSettings] = useState(null);
  const [profile, setProfile] = useState({ name: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get('/api/settings').then(r => setSettings(r.data)).catch(() => {});
    if (user) setProfile({ name: user.name || '', phone: user.phone || '' });
  }, [user]);

  const saveProfile = async () => {
    setSaving(true);
    await api.put('/api/settings/profile', profile);
    await checkAuth();
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const updateNotifPref = async (key, value) => {
    const newPrefs = { ...settings?.notification_prefs, [key]: value };
    setSettings({ ...settings, notification_prefs: newPrefs });
    await api.put('/api/settings', { notification_prefs: newPrefs });
  };

  return (
    <div className="p-4 lg:p-8 space-y-6 fade-in" data-testid="settings-page">
      <h1 className="font-heading text-2xl lg:text-3xl font-bold tracking-tight">Settings</h1>

      {/* Profile */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="font-heading font-semibold text-lg flex items-center gap-2"><User className="w-5 h-5 text-cg-primary" /> Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-zinc-500 font-medium">Name</label>
            <input value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} data-testid="settings-name-input"
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-zinc-500 font-medium">Phone</label>
            <input value={profile.phone} onChange={e => setProfile({ ...profile, phone: e.target.value })} data-testid="settings-phone-input"
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all" />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Mail className="w-3.5 h-3.5" /> {user?.email}
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-500 ml-2">
            <Shield className="w-3.5 h-3.5" /> {user?.role}
          </div>
        </div>
        <button onClick={saveProfile} disabled={saving} data-testid="save-profile-btn"
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-cg-primary hover:bg-blue-600 text-white text-sm font-medium transition-all active:scale-[0.98] disabled:opacity-50">
          {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save className="w-4 h-4" />}
          {saved ? 'Saved!' : 'Save Changes'}
        </button>
      </div>

      {/* Notification Preferences */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="font-heading font-semibold text-lg flex items-center gap-2"><Bell className="w-5 h-5 text-amber-400" /> Notification Preferences</h2>
        {[
          { key: 'push_enabled', label: 'Push Notifications', desc: 'Receive push notifications' },
          { key: 'emergency_alerts', label: 'Emergency Alerts', desc: 'Critical crash and SOS alerts' },
          { key: 'trip_notifications', label: 'Trip Updates', desc: 'Trip completion summaries' },
          { key: 'battery_alerts', label: 'Battery Alerts', desc: 'Low device battery warnings' },
          { key: 'maintenance_alerts', label: 'Maintenance Alerts', desc: 'Firmware and device updates' },
        ].map(pref => (
          <div key={pref.key} className="flex items-center justify-between py-2">
            <div>
              <p className="text-sm font-medium">{pref.label}</p>
              <p className="text-xs text-zinc-500">{pref.desc}</p>
            </div>
            <button onClick={() => updateNotifPref(pref.key, !settings?.notification_prefs?.[pref.key])}
              data-testid={`toggle-${pref.key}`}
              className={`w-12 h-7 rounded-full transition-all duration-300 ${
                settings?.notification_prefs?.[pref.key] ? 'bg-cg-primary' : 'bg-zinc-700'
              }`}>
              <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-300 ml-1 ${
                settings?.notification_prefs?.[pref.key] ? 'translate-x-5' : 'translate-x-0'
              }`} />
            </button>
          </div>
        ))}
      </div>

      {/* Account Actions */}
      <div className="glass-card p-6 space-y-3">
        <h2 className="font-heading font-semibold text-lg flex items-center gap-2"><SettingsIcon className="w-5 h-5 text-zinc-400" /> Account</h2>
        <button onClick={logout} data-testid="settings-logout-btn"
          className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-white/5 transition-all text-cg-danger">
          <LogOut className="w-5 h-5" />
          <span className="text-sm font-medium">Sign Out</span>
          <ChevronRight className="w-4 h-4 ml-auto" />
        </button>
      </div>
    </div>
  );
}
