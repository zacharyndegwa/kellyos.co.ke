'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Link from 'next/link';
import GoogleButton from '@/components/GoogleButton';
import EmailSignIn from '@/components/EmailSignIn';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'legacy' | 'passwordless'>('passwordless');
  const router = useRouter();

  const handleLegacyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('http://localhost:4000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || 'Login failed');
        setLoading(false);
        return;
      }
      const token = data.token;
      localStorage.setItem('kws_token', token);
      toast.success('Logged in');
      router.push('/');
    } catch (err) {
      console.error(err);
      toast.error('Network error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md p-6">
      <h1 className="text-center text-2xl font-semibold">Welcome back</h1>
      <p className="mt-2 text-center text-sm text-slate-600">Choose how you'd like to sign in</p>

      <div className="mt-6 space-y-6">
        {/* Social sign-in */}
        <div className="space-y-3">
          <GoogleButton />
        </div>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="bg-white px-2 text-slate-500">or</span>
          </div>
        </div>

        {mode === 'passwordless' ? (
          <>
            <EmailSignIn />
            <button
              onClick={() => setMode('legacy')}
              className="mt-2 w-full text-center text-sm text-slate-600 hover:text-black"
            >
              Sign in with password instead
            </button>
          </>
        ) : (
          <form className="space-y-4" onSubmit={handleLegacyLogin}>
            <div>
              <label className="block text-sm font-medium text-gray-700">Email</label>
              <input
                className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Password</label>
              <input
                className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded bg-black px-4 py-2 text-white hover:bg-black/90 disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
            <button
              type="button"
              onClick={() => setMode('passwordless')}
              className="w-full text-center text-sm text-slate-600 hover:text-black"
            >
              Sign in with magic link instead
            </button>
          </form>
        )}

        <p className="text-center text-sm text-slate-600">
          Don't have an account?{' '}
          <Link href="/register" className="font-medium text-black hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
