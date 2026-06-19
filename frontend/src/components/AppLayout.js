import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import {
  LayoutDashboard, Car, MapPin, AlertTriangle, Navigation, Bell,
  Settings, Shield, Users, FileText, Cpu, LogOut, Menu, X, ChevronRight
} from 'lucide-react';

const navItems = [
  { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/vehicles', icon: Car, label: 'Vehicles' },
  { path: '/tracking', icon: MapPin, label: 'Tracking' },
  { path: '/emergency', icon: AlertTriangle, label: 'Emergency' },
  { path: '/crashes', icon: Shield, label: 'Crashes' },
  { path: '/trips', icon: Navigation, label: 'Trips' },
  { path: '/devices', icon: Cpu, label: 'Devices' },
  { path: '/family', icon: Users, label: 'Family' },
  { path: '/insurance', icon: FileText, label: 'Insurance' },
  { path: '/notifications', icon: Bell, label: 'Alerts' },
  { path: '/settings', icon: Settings, label: 'Settings' },
];

const mobileNavItems = [
  { path: '/dashboard', icon: LayoutDashboard, label: 'Home' },
  { path: '/tracking', icon: MapPin, label: 'Track' },
  { path: '/emergency', icon: AlertTriangle, label: 'SOS' },
  { path: '/notifications', icon: Bell, label: 'Alerts' },
  { path: '/settings', icon: Settings, label: 'More' },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    api.get('/api/notifications/unread-count').then(r => setUnreadCount(r.data.count)).catch(() => {});
    const interval = setInterval(() => {
      api.get('/api/notifications/unread-count').then(r => setUnreadCount(r.data.count)).catch(() => {});
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex h-screen bg-cg-bg overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 border-r border-white/5 bg-cg-surface">
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cg-primary/20 flex items-center justify-center">
            <Shield className="w-5 h-5 text-cg-primary" />
          </div>
          <div>
            <h1 className="font-heading font-bold text-lg tracking-tight">Crash Guard</h1>
            <p className="text-xs text-zinc-500">Vehicle Protection</p>
          </div>
        </div>
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              data-testid={`nav-${item.label.toLowerCase()}`}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-cg-primary/10 text-cg-primary'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              <span>{item.label}</span>
              {item.label === 'Alerts' && unreadCount > 0 && (
                <span className="ml-auto bg-cg-danger text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">{unreadCount}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-white/5">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cg-primary to-blue-700 flex items-center justify-center text-sm font-bold">
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.name || 'User'}</p>
              <p className="text-xs text-zinc-500 truncate">{user?.email}</p>
            </div>
            <button onClick={logout} data-testid="logout-btn" className="p-2 rounded-xl hover:bg-white/5 text-zinc-400 hover:text-white transition-colors">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 bg-cg-surface slide-up">
            <div className="p-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Shield className="w-6 h-6 text-cg-primary" />
                <h1 className="font-heading font-bold text-lg">Crash Guard</h1>
              </div>
              <button onClick={() => setSidebarOpen(false)} className="p-2 rounded-xl hover:bg-white/5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="px-3 space-y-1">
              {navItems.map(item => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${
                      isActive ? 'bg-cg-primary/10 text-cg-primary' : 'text-zinc-400 hover:text-white hover:bg-white/5'
                    }`
                  }
                >
                  <item.icon className="w-5 h-5" />
                  <span>{item.label}</span>
                  <ChevronRight className="w-4 h-4 ml-auto opacity-30" />
                </NavLink>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile Header */}
        <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-white/5 bg-cg-surface/80 backdrop-blur-xl">
          <button onClick={() => setSidebarOpen(true)} data-testid="mobile-menu-btn" className="p-2 rounded-xl hover:bg-white/5">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-cg-primary" />
            <span className="font-heading font-bold">Crash Guard</span>
          </div>
          <NavLink to="/notifications" className="p-2 rounded-xl hover:bg-white/5 relative">
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-cg-danger rounded-full" />}
          </NavLink>
        </header>

        <div className="flex-1 overflow-y-auto pb-20 lg:pb-0">
          <Outlet />
        </div>

        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 glass-nav flex justify-around items-center py-2 px-1 z-40" data-testid="mobile-bottom-nav">
          {mobileNavItems.map(item => {
            const isActive = location.pathname === item.path;
            const isSOS = item.label === 'SOS';
            return (
              <NavLink
                key={item.path}
                to={item.path}
                data-testid={`mobile-nav-${item.label.toLowerCase()}`}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-2xl transition-all ${
                  isSOS ? '' : isActive ? 'text-cg-primary' : 'text-zinc-500'
                }`}
              >
                {isSOS ? (
                  <div className="w-12 h-12 -mt-4 rounded-full bg-cg-danger flex items-center justify-center shadow-lg shadow-red-500/30">
                    <item.icon className="w-6 h-6 text-white" />
                  </div>
                ) : (
                  <item.icon className="w-5 h-5" />
                )}
                <span className={`text-[10px] font-medium ${isSOS ? 'text-cg-danger mt-0.5' : ''}`}>{item.label}</span>
                {item.label === 'Alerts' && unreadCount > 0 && (
                  <span className="absolute -top-0.5 right-0 w-4 h-4 bg-cg-danger rounded-full text-[8px] flex items-center justify-center font-bold">{unreadCount}</span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </main>
    </div>
  );
}
