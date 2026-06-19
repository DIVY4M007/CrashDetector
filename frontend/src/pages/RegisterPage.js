import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatApiError } from '../utils/api';
import { Shield, Mail, Lock, User, Phone, Eye, EyeOff, ArrowRight } from 'lucide-react';

export default function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(name, email, password, phone);
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cg-bg flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-10 fade-in">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-cg-primary/15 flex items-center justify-center mb-5">
            <Shield className="w-8 h-8 text-cg-primary" />
          </div>
          <h1 className="font-heading text-3xl font-bold tracking-tight mb-2">Create Account</h1>
          <p className="text-zinc-500 text-sm">Join Crash Guard today</p>
        </div>

        <form onSubmit={handleSubmit} className="glass-card p-8 space-y-5 slide-up" data-testid="register-form">
          {error && (
            <div className="bg-cg-danger/10 border border-cg-danger/20 rounded-2xl px-4 py-3 text-sm text-cg-danger" data-testid="register-error">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Full Name</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input type="text" value={name} onChange={e => setName(e.target.value)} data-testid="register-name-input"
                className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-4 py-3.5 text-sm focus:outline-none focus:border-cg-primary focus:ring-1 focus:ring-cg-primary transition-all placeholder:text-zinc-600"
                placeholder="John Doe" required />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Email</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} data-testid="register-email-input"
                className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-4 py-3.5 text-sm focus:outline-none focus:border-cg-primary focus:ring-1 focus:ring-cg-primary transition-all placeholder:text-zinc-600"
                placeholder="you@example.com" required />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Phone</label>
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} data-testid="register-phone-input"
                className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-4 py-3.5 text-sm focus:outline-none focus:border-cg-primary focus:ring-1 focus:ring-cg-primary transition-all placeholder:text-zinc-600"
                placeholder="+1 (555) 000-0000" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} data-testid="register-password-input"
                className="w-full bg-white/5 border border-white/10 rounded-2xl pl-11 pr-12 py-3.5 text-sm focus:outline-none focus:border-cg-primary focus:ring-1 focus:ring-cg-primary transition-all placeholder:text-zinc-600"
                placeholder="Min 6 characters" required minLength={6} />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} data-testid="register-submit-btn"
            className="w-full bg-cg-primary hover:bg-blue-600 text-white font-semibold py-3.5 rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50">
            {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Create Account <ArrowRight className="w-4 h-4" /></>}
          </button>
        </form>

        <p className="text-center mt-6 text-sm text-zinc-500">
          Already have an account?{' '}
          <Link to="/login" data-testid="go-to-login" className="text-cg-primary hover:text-blue-400 font-medium transition-colors">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
