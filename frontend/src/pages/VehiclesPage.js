import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { Car, Plus, Edit2, Trash2, X, ChevronRight } from 'lucide-react';

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ make: '', model: '', year: 2024, plate_number: '', color: '', vin: '' });

  useEffect(() => {
    api.get('/api/vehicles').then(r => { setVehicles(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const addVehicle = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/api/vehicles', form);
    setVehicles([...vehicles, data]);
    setForm({ make: '', model: '', year: 2024, plate_number: '', color: '', vin: '' });
    setShowAdd(false);
  };

  const deleteVehicle = async (id) => {
    await api.delete(`/api/vehicles/${id}`);
    setVehicles(vehicles.filter(v => v._id !== id));
  };

  if (loading) return <div className="p-6 space-y-4"><div className="skeleton h-8 w-48" />{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-24 rounded-3xl" />)}</div>;

  return (
    <div className="p-4 lg:p-8 space-y-6 fade-in" data-testid="vehicles-page">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl lg:text-3xl font-bold tracking-tight">Vehicles</h1>
        <button onClick={() => setShowAdd(true)} data-testid="add-vehicle-btn"
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-cg-primary text-white text-sm font-medium hover:bg-blue-600 transition-all active:scale-[0.98]">
          <Plus className="w-4 h-4" /> Add Vehicle
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {vehicles.map(v => (
          <div key={v._id} className="glass-card p-6 group" data-testid={`vehicle-item-${v._id}`}>
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center">
                  <Car className="w-6 h-6 text-blue-400" />
                </div>
                <div>
                  <h3 className="font-heading font-semibold">{v.make} {v.model}</h3>
                  <p className="text-xs text-zinc-500">{v.year} &middot; {v.plate_number}</p>
                </div>
              </div>
              <button onClick={() => deleteVehicle(v._id)} data-testid={`delete-vehicle-${v._id}`}
                className="p-2 rounded-xl hover:bg-white/5 text-zinc-600 hover:text-cg-danger transition-all opacity-0 group-hover:opacity-100">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-4 text-xs text-zinc-500">
              {v.color && <span>Color: {v.color}</span>}
              {v.vin && <span>VIN: {v.vin.slice(0, 8)}...</span>}
              <span className={`ml-auto px-2 py-0.5 rounded-full ${v.status === 'active' ? 'bg-green-500/10 text-green-400' : 'bg-zinc-500/10 text-zinc-400'}`}>
                {v.status}
              </span>
            </div>
            {v.device && (
              <div className="mt-3 pt-3 border-t border-white/5 flex items-center gap-2 text-xs text-zinc-500">
                <span className="w-2 h-2 rounded-full bg-green-400" />
                <span>Device: {v.device.serial_number} &middot; Battery: {v.device.battery_level}%</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {vehicles.length === 0 && (
        <div className="glass-card p-12 text-center">
          <Car className="w-12 h-12 mx-auto text-zinc-600 mb-4" />
          <h3 className="font-heading font-semibold text-lg mb-2">No Vehicles</h3>
          <p className="text-sm text-zinc-500 mb-4">Add your first vehicle to get started</p>
          <button onClick={() => setShowAdd(true)} className="px-6 py-3 rounded-2xl bg-cg-primary text-white text-sm font-medium">Add Vehicle</button>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" data-testid="add-vehicle-modal">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowAdd(false)} />
          <form onSubmit={addVehicle} className="relative glass-card p-6 w-full max-w-lg space-y-4 slide-up bg-cg-surface">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-heading font-semibold text-lg">Add Vehicle</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="p-1 rounded-lg hover:bg-white/5"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input value={form.make} onChange={e => setForm({ ...form, make: e.target.value })} data-testid="vehicle-make-input"
                placeholder="Make (e.g. Tesla)" required className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all placeholder:text-zinc-600" />
              <input value={form.model} onChange={e => setForm({ ...form, model: e.target.value })} data-testid="vehicle-model-input"
                placeholder="Model (e.g. Model 3)" required className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all placeholder:text-zinc-600" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="number" value={form.year} onChange={e => setForm({ ...form, year: parseInt(e.target.value) })} data-testid="vehicle-year-input"
                placeholder="Year" required className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all placeholder:text-zinc-600" />
              <input value={form.plate_number} onChange={e => setForm({ ...form, plate_number: e.target.value })} data-testid="vehicle-plate-input"
                placeholder="Plate Number" required className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all placeholder:text-zinc-600" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input value={form.color} onChange={e => setForm({ ...form, color: e.target.value })} data-testid="vehicle-color-input"
                placeholder="Color" className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all placeholder:text-zinc-600" />
              <input value={form.vin} onChange={e => setForm({ ...form, vin: e.target.value })} data-testid="vehicle-vin-input"
                placeholder="VIN (optional)" className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-cg-primary transition-all placeholder:text-zinc-600" />
            </div>
            <button type="submit" data-testid="save-vehicle-btn"
              className="w-full bg-cg-primary hover:bg-blue-600 text-white font-semibold py-3 rounded-2xl transition-all active:scale-[0.98]">
              Add Vehicle
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
