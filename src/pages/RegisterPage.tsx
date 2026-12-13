import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const { error: signErr } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (signErr) {
      setError(signErr.message);
    } else {
      alert('Pendaftaran berhasil! Silakan login.');
      navigate('/login');
    }
  };

  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <h1 className="text-xl font-bold text-white">Daftar Akun Baru</h1>
      {error && <p className="mt-3 rounded-lg bg-rose-500/10 p-2 text-xs text-rose-400">{error}</p>}
      <form onSubmit={handleRegister} className="mt-4 space-y-3">
        <input
          required
          placeholder="Nama Lengkap"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700"
        />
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
          minLength={6}
          placeholder="Kata Sandi (min. 6 karakter)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700"
        />
        <button className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          Daftar
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-slate-400">
        Sudah punya akun? <Link to="/login" className="text-indigo-400 hover:underline">Masuk</Link>
      </p>
    </div>
  );
}
