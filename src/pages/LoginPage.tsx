import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const { error: authErr } = await supabase.auth.signInWithPassword({ email, password });
    if (authErr) {
      setError(authErr.message);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <h1 className="text-xl font-bold text-white">Masuk ke RekberGame</h1>
      {error && <p className="mt-3 rounded-lg bg-rose-500/10 p-2 text-xs text-rose-400">{error}</p>}
      <form onSubmit={handleLogin} className="mt-4 space-y-3">
        <input
          type="email"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700"
        />
        <input
          type="password"
          required
          placeholder="Kata Sandi"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700"
        />
        <button className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          Masuk
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-slate-400">
        Belum punya akun? <Link to="/register" className="text-indigo-400 hover:underline">Daftar</Link>
      </p>
    </div>
  );
}
