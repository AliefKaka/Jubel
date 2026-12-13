import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';

export function SellerDashboard() {
  const { profile } = useAuthStore();
  const [gameTitle, setGameTitle] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'game_account' | 'instant_topup'>('game_account');
  const [price, setPrice] = useState('100000');

  const createProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const { error } = await supabase.from('products').insert({
      seller_id: profile.id,
      game_title: gameTitle,
      title,
      description,
      type,
      price: Number(price),
      stock: 1,
    });
    if (error) alert(error.message);
    else {
      alert('Produk berhasil dipublikasikan!');
      setTitle('');
      setDescription('');
    }
  };

  return (
    <div className="mx-auto max-w-xl p-6">
      <form onSubmit={createProduct} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h1 className="text-lg font-bold text-white">Tambah Produk Marketplace</h1>
        <input required placeholder="Nama Game (contoh: Mobile Legends)" value={gameTitle} onChange={(e) => setGameTitle(e.target.value)} className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700" />
        <input required placeholder="Judul Listing" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700" />
        <select value={type} onChange={(e) => setType(e.target.value as 'game_account' | 'instant_topup')} className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700">
          <option value="game_account">Akun Game (Via Forum Rekber)</option>
          <option value="instant_topup">Top-Up Instan</option>
        </select>
        <input required type="number" min={1000} placeholder="Harga (Rp)" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-lg bg-slate-950 p-2.5 font-mono text-sm ring-1 ring-slate-700" />
        <textarea required placeholder="Deskripsi lengkap akun/produk..." value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700" rows={4} />
        <button className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          Publikasikan Produk
        </button>
      </form>
    </div>
  );
}
