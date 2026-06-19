import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { Cpu, Battery, Signal, Wifi, RefreshCw, Activity, Clock, ChevronRight } from 'lucide-react';

export default function DevicesPage() {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/devices').then(r => { setDevices(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 space-y-4"><div className="skeleton h-8 w-48" />{[...Array(2)].map((_, i) => <div key={i} className="skeleton h-40 rounded-3xl" />)}</div>;

  return (
    <div className="p-4 lg:p-8 space-y-6 fade-in" data-testid="devices-page">
      <h1 className="font-heading text-2xl lg:text-3xl font-bold tracking-tight">Devices</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {devices.map(d => (
          <div key={d._id} className="glass-card p-6" data-testid={`device-${d._id}`}>
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                  d.status === 'online' ? 'bg-green-500/10' : 'bg-zinc-500/10'
                }`}>
                  <Cpu className={`w-6 h-6 ${d.status === 'online' ? 'text-green-400' : 'text-zinc-500'}`} />
                </div>
                <div>
                  <h3 className="font-heading font-semibold">{d.serial_number}</h3>
                  <p className="text-xs text-zinc-500">Firmware v{d.firmware_version}</p>
                </div>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                d.status === 'online' ? 'bg-green-500/10 text-green-400' : 'bg-zinc-500/10 text-zinc-400'
              }`}>
                {d.status}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="bg-white/5 rounded-xl p-3 text-center">
                <Battery className={`w-4 h-4 mx-auto mb-1 ${d.battery_level > 50 ? 'text-green-400' : d.battery_level > 20 ? 'text-orange-400' : 'text-red-400'}`} />
                <p className="text-sm font-semibold">{d.battery_level}%</p>
                <p className="text-[10px] text-zinc-600">Battery</p>
              </div>
              <div className="bg-white/5 rounded-xl p-3 text-center">
                <Signal className="w-4 h-4 mx-auto mb-1 text-blue-400" />
                <p className="text-sm font-semibold">{d.signal_strength}%</p>
                <p className="text-[10px] text-zinc-600">Signal</p>
              </div>
              <div className="bg-white/5 rounded-xl p-3 text-center">
                <Clock className="w-4 h-4 mx-auto mb-1 text-zinc-400" />
                <p className="text-sm font-semibold">{d.last_sync ? new Date(d.last_sync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--'}</p>
                <p className="text-[10px] text-zinc-600">Last Sync</p>
              </div>
            </div>

            {d.accelerometer && (
              <div className="border-t border-white/5 pt-3">
                <p className="text-xs text-zinc-500 mb-2">Sensor Data</p>
                <div className="flex gap-4 text-xs text-zinc-400">
                  <span>Accel: x={d.accelerometer.x?.toFixed(2)} y={d.accelerometer.y?.toFixed(2)} z={d.accelerometer.z?.toFixed(2)}</span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {devices.length === 0 && (
        <div className="glass-card p-12 text-center">
          <Cpu className="w-12 h-12 mx-auto text-zinc-600 mb-4" />
          <h3 className="font-heading font-semibold text-lg mb-2">No Devices</h3>
          <p className="text-sm text-zinc-500">Pair a Crash Guard device to start monitoring</p>
        </div>
      )}
    </div>
  );
}
