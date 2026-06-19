import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { Bell, Check, CheckCheck, AlertTriangle, Info, CheckCircle, Trash2 } from 'lucide-react';

const typeIcons = {
  emergency: { icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10' },
  warning: { icon: AlertTriangle, color: 'text-orange-400', bg: 'bg-orange-500/10' },
  success: { icon: CheckCircle, color: 'text-green-400', bg: 'bg-green-500/10' },
  info: { icon: Info, color: 'text-blue-400', bg: 'bg-blue-500/10' },
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/notifications').then(r => { setNotifications(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const markRead = async (id) => {
    await api.put(`/api/notifications/${id}/read`);
    setNotifications(notifications.map(n => n._id === id ? { ...n, read: true } : n));
  };

  const markAllRead = async () => {
    await api.put('/api/notifications/read-all');
    setNotifications(notifications.map(n => ({ ...n, read: true })));
  };

  if (loading) return <div className="p-6 space-y-4"><div className="skeleton h-8 w-48" />{[...Array(5)].map((_, i) => <div key={i} className="skeleton h-20 rounded-3xl" />)}</div>;

  const unread = notifications.filter(n => !n.read).length;

  return (
    <div className="p-4 lg:p-8 space-y-6 fade-in" data-testid="notifications-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl lg:text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-zinc-500 mt-1">{unread} unread</p>
        </div>
        {unread > 0 && (
          <button onClick={markAllRead} data-testid="mark-all-read-btn"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cg-primary/10 text-cg-primary text-sm font-medium hover:bg-cg-primary/20 transition-all">
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        )}
      </div>

      <div className="space-y-2">
        {notifications.map(n => {
          const config = typeIcons[n.type] || typeIcons.info;
          const IconComp = config.icon;
          return (
            <div key={n._id} onClick={() => !n.read && markRead(n._id)}
              className={`glass-card px-5 py-4 flex items-start gap-4 cursor-pointer transition-all hover:-translate-y-0.5 ${!n.read ? 'border-l-2 border-l-cg-primary' : 'opacity-70'}`}
              data-testid={`notification-${n._id}`}>
              <div className={`w-10 h-10 rounded-2xl ${config.bg} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                <IconComp className={`w-5 h-5 ${config.color}`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${!n.read ? 'text-white' : 'text-zinc-400'}`}>{n.title}</p>
                <p className="text-xs text-zinc-500 mt-0.5">{n.body}</p>
                <p className="text-[10px] text-zinc-600 mt-1">{new Date(n.created_at).toLocaleString()}</p>
              </div>
              {!n.read && <div className="w-2.5 h-2.5 rounded-full bg-cg-primary flex-shrink-0 mt-2" />}
            </div>
          );
        })}
        {notifications.length === 0 && (
          <div className="glass-card p-12 text-center">
            <Bell className="w-12 h-12 mx-auto text-zinc-600 mb-4" />
            <h3 className="font-heading font-semibold text-lg mb-2">No Notifications</h3>
            <p className="text-sm text-zinc-500">You're all caught up!</p>
          </div>
        )}
      </div>
    </div>
  );
}
