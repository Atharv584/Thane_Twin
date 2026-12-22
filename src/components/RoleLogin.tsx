import { useState, type FormEvent } from 'react';
import { SignIn, UserPlus } from '@phosphor-icons/react';

export type UserRole = 'admin' | 'citizen' | 'police' | 'hospitals' | 'tmc';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  unit: string | null;
}

interface RoleLoginProps {
  onLogin: (user: AuthUser) => void;
}

export function RoleLogin({ onLogin }: RoleLoginProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const body = mode === 'signup' ? { name, email, password } : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Authentication failed.');

      onLogin(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[100dvh] w-full bg-[#f4f4f5] text-[#111111] flex items-center justify-center p-4 sm:p-6 select-none">
      <div className="w-full max-w-md bg-white border border-[#d4d4d8]">
        {/* Solid Black Header */}
        <div className="bg-[#111111] text-white px-5 py-3 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider">
            THANE DIGITAL TWIN
          </span>
          <span className="font-mono text-[11px] text-zinc-400">
            AUTHENTICATION
          </span>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 border-b border-[#d4d4d8]">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`py-2.5 text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'signin'
                ? 'bg-[#111111] text-white'
                : 'bg-[#f4f4f5] text-zinc-600 hover:text-[#111111]'
            }`}
          >
            <SignIn size={14} weight="light" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`py-2.5 text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'signup'
                ? 'bg-[#111111] text-white'
                : 'bg-[#f4f4f5] text-zinc-600 hover:text-[#111111]'
            }`}
          >
            <UserPlus size={14} weight="light" />
            <span>Citizen Sign Up</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div>
            <h1 className="text-base font-bold tracking-tight text-[#111111]">
              {mode === 'signin'
                ? 'Sign In to Your Account'
                : 'Create Free Citizen Account'}
            </h1>
            <p className="text-xs text-zinc-500 mt-1">
              {mode === 'signin'
                ? 'Enter your Citizen email or Authority Login ID & password.'
                : 'Register with your name, email, and password to access Thane Digital Twin.'}
            </p>
          </div>

          {mode === 'signup' && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Joshi"
                className="w-full px-3 py-2 border border-[#d4d4d8] text-xs focus:outline-none focus:border-[#111111]"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1">
              {mode === 'signin' ? 'Email / Authority Login ID' : 'Email Address'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                mode === 'signin'
                  ? 'e.g. admin@thane.gov.in or citizen@example.com'
                  : 'you@example.com'
              }
              className="w-full px-3 py-2 border border-[#d4d4d8] text-xs focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 border border-[#d4d4d8] text-xs focus:outline-none focus:border-[#111111]"
            />
          </div>

          {error && <div className="font-mono text-xs text-red-600">{error}</div>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#111111] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>
      </div>
    </main>
  );
}
