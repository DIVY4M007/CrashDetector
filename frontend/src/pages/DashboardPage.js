import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  Car, Cpu, Navigation, Shield, AlertTriangle, Bell, Users,
  Battery, Signal, MapPin, TrendingUp, Clock, ChevronRight, Gauge, Activity
} from 'lucide-react';

function StatCard({ icon: Icon, label, value, color, to }) {
  const Wrapper = to ? Link : 'div';
  return (
    <Wrapper to={to} data-testid={`stat-${label.toLowerCase().replace(/\s/g, '-')}`}
      className="glass-card p-5 flex items-center gap-4 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer group">
      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-zinc-500 font-medium uppercase tracking-wider">{label}</p>
        <p className="text-xl font-heading font-bold mt-0.5">{value}</p>
      </div>
      {to && <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400 transition-colors" />}
    </Wrapper>
  );
}

function VehicleCard({ vehicle }) {
  const device = vehicle.device;
  return (
    <Link to="/tracking" data-testid={`vehicle-card-${vehicle._id}`}
      className="glass-card p-6 hover:-translate-y-1 transition-all duration-300 group">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-heading font-semibold text-lg">{vehicle.make} {vehicle.model}</h3>
          <p className="text-sm text-zinc-500">{vehicle.year} &middot; {vehicle.plate_number}</p>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-medium ${
          vehicle.status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-zinc-500/10 text-zinc-400'
        }`}>
          {vehicle.status === 'active' ? 'Protected' : vehicle.status}
        </div>
      </div>
      {device && (
        <div className="flex items-center gap-4 text-xs text-zinc-500">
          <span className="flex items-center gap-1"><Battery className="w-3.5 h-3.5" /> {device.battery_level}%</span>
          <span className="flex items-center gap-1"><Signal className="w-3.5 h-3.5" /> {device.signal_strength}%</span>
          <span className="flex items-center gap-1"><Cpu className="w-3.5 h-3.5" /> v{device.firmware_version}</span>
        </div>
      )}
      {!device && <p className="text-xs text-zinc-600">No device paired</p>}
    </Link>
  );
}

function DrivingScore({ score }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const progress = ((score || 0) / 100) * circumference;
  const color = score >= 80 ? '#34C759' : score >= 60 ? '#FF9500' : '#FF3B30';

  return (
    <div className="glass-card p-6 flex flex-col items-center" data-testid="driving-score-card">
      <p className="text-xs text-zinc-500 font-medium uppercase tracking-wider mb-4">Driving Score</p>
      <div className="relative w-32 h-32">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
          <circle cx="60" cy="60" r={radius} fill="none" stroke={color} strokeWidth="8"
            strokeDasharray={circumference} strokeDashoffset={circumference - progress}
            strokeLinecap="round" className="transition-all duration-1000 ease-out" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-heading text-3xl font-bold" style={{ color }}>{score || 0}</span>
          <span className="text-[10px] text-zinc-500 mt-0.5">/ 100</span>
        </div>
      </div>
      <p className="text-sm text-zinc-400 mt-3">
        {score >= 80 ? 'Excellent Driver' : score >= 60 ? 'Good Driver' : 'Needs Improvement'}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/dashboard').then(r => { setData(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="skeleton h-8 w-48" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-24" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[...Array(2)].map((_, i) => <div key={i} className="skeleton h-48" />)}
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};

  return (
    <div className="p-4 lg:p-8 space-y-6 fade-in" data-testid="dashboard-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl lg:text-3xl font-bold tracking-tight">
            Hello, {data?.user?.name?.split(' ')[0] || 'User'}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">Your vehicles are protected</p>
        </div>
        <Link to="/emergency" data-testid="dashboard-sos-btn"
          className="w-14 h-14 rounded-full bg-cg-danger flex items-center justify-center shadow-lg shadow-red-500/20 hover:shadow-red-500/40 transition-all active:scale-95">
          <AlertTriangle className="w-6 h-6 text-white" />
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        <StatCard icon={Car} label="Vehicles" value={stats.vehicles || 0} color="bg-blue-500/10 text-blue-400" to="/vehicles" />
        <StatCard icon={Cpu} label="Devices" value={stats.devices || 0} color="bg-purple-500/10 text-purple-400" to="/devices" />
        <StatCard icon={Navigation} label="Trips" value={stats.total_trips || 0} color="bg-emerald-500/10 text-emerald-400" to="/trips" />
        <StatCard icon={Shield} label="Crashes" value={stats.crashes || 0} color="bg-red-500/10 text-red-400" to="/crashes" />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
        {/* Vehicles */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-semibold">Your Vehicles</h2>
            <Link to="/vehicles" className="text-xs text-cg-primary font-medium hover:text-blue-400 transition-colors">View All</Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(data?.vehicles || []).map(v => <VehicleCard key={v._id} vehicle={v} />)}
            {(!data?.vehicles || data.vehicles.length === 0) && (
              <div className="glass-card p-8 col-span-2 text-center">
                <Car className="w-10 h-10 mx-auto text-zinc-600 mb-3" />
                <p className="text-zinc-500">No vehicles added yet</p>
                <Link to="/vehicles" className="text-sm text-cg-primary mt-2 inline-block">Add Vehicle</Link>
              </div>
            )}
          </div>

          {/* Recent Trips */}
          <div className="flex items-center justify-between mt-6">
            <h2 className="font-heading text-lg font-semibold">Recent Trips</h2>
            <Link to="/trips" className="text-xs text-cg-primary font-medium hover:text-blue-400 transition-colors">View All</Link>
          </div>
          <div className="space-y-2">
            {(data?.recent_trips || []).map(trip => (
              <div key={trip._id} className="glass-card px-5 py-4 flex items-center gap-4" data-testid={`trip-${trip._id}`}>
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center">
                  <Navigation className="w-5 h-5 text-emerald-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{trip.distance_km || 0} km</p>
                  <p className="text-xs text-zinc-500">{trip.duration_minutes ? `${Math.round(trip.duration_minutes)} min` : 'Active'} &middot; Score: {trip.driving_score || '-'}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-zinc-500">{trip.started_at ? new Date(trip.started_at).toLocaleDateString() : ''}</p>
                  <p className="text-[10px] text-zinc-600 mt-0.5">Avg {trip.avg_speed || 0} km/h</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-4">
          <DrivingScore score={data?.user?.driving_score || 87} />

          {/* Quick Actions */}
          <div className="glass-card p-5 space-y-3">
            <p className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Quick Actions</p>
            {[
              { icon: MapPin, label: 'Live Tracking', to: '/tracking', color: 'text-blue-400' },
              { icon: Users, label: 'Emergency Contacts', to: '/emergency', color: 'text-red-400' },
              { icon: Bell, label: `Notifications (${stats.unread_notifications || 0})`, to: '/notifications', color: 'text-amber-400' },
              { icon: Activity, label: 'Crash History', to: '/crashes', color: 'text-purple-400' },
            ].map(a => (
              <Link key={a.to} to={a.to} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-all group">
                <a.icon className={`w-4 h-4 ${a.color}`} />
                <span className="text-sm flex-1">{a.label}</span>
                <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
