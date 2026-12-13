import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { formatRupiah } from '../lib/feeCalculator';
import { useAuthStore } from '../store/useAuthStore';
import { RekberAdminSelector } from '../components/rekber/RekberAdminSelector';
import type { Product } from '../types/database';

export function MarketplacePage() {
  const { profile } = useAuthStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'game_account' | 'instant_topup'>('all');
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedAdminId, setSelectedAdminId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    setLoading(true);
    supabase
      .from('products')
      .select('*')
      .eq('is_active', true)
      .gt('stock', 0)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          setFetchError(error.message);
        } else if (data) {
          setProducts(data as Product[]);
        }
        setLoading(false);
      });
  }, []);

  const filteredProducts = products.filter((p) => {
    const matchType = filterType === 'all' || p.type === filterType;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.game_title.toLowerCase().includes(q);
    return matchType && matchSearch;
  });

  const handleCheckout = async () => {
    if (!selectedProduct) return;
    if (!profile) {
      alert('Silakan login terlebih dahulu untuk melakukan pembelian.');
      return;
    }
    if (selectedProduct.type === 'game_account' && !selectedAdminId) {
      alert('Pilih Admin Rekber terlebih dahulu.');
      return;
    }

    setProcessing(true);
    const { data, error } = await supabase.functions.invoke('create-payment', {
      body: {
        product_id: selectedProduct.id,
        rekber_admin_id: selectedProduct.type === 'game_account' ? selectedAdminId : null,
      },
    });
    setProcessing(false);

    if (error || !data?.redirect_url) {
      alert(`Gagal membuat pembayaran: ${error?.message ?? data?.error ?? 'Unknown error'}`);
      return;
    }

    window.open(data.redirect_url, '_blank');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 p-6 sm:p-8">
        <span className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          Escrow Otomatis • Konfirmasi Pembeli
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Marketplace Akun & Top-Up Game
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          Setiap pembelian akun game dilindungi Forum Rekber otomatis dengan tarif transparan. Dana baru dilepas ke penjual setelah pembeli menekan tombol Konfirmasi Selesai.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {!profile ? (
            <>
              <Link to="/login" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
                Masuk Akun
              </Link>
              <Link to="/register" className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800">
                Daftar Baru
              </Link>
            </>
          ) : (
            <Link to="/dashboard/buyer" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
              Lihat Transaksi & Forum Saya
            </Link>
          )}
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {(['all', 'game_account', 'instant_topup'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                filterType === t ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-300 ring-1 ring-slate-800 hover:bg-slate-800'
              }`}
            >
              {t === 'all' ? 'Semua' : t === 'game_account' ? 'Akun Game (Rekber)' : 'Top-Up Instan'}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari game atau judul akun..."
          className="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm text-white ring-1 ring-slate-800 focus:outline-none focus:ring-indigo-500 sm:w-64"
        />
      </div>

      {fetchError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
          Gagal memuat katalog produk: {fetchError}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60" />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
          <p className="text-sm font-medium text-slate-200">Belum ada produk aktif di katalog.</p>
          <p className="mt-1 text-xs text-slate-400">
            Login sebagai Founder atau Penjual terverifikasi untuk mulai menambahkan listing akun game atau top-up instan.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            {profile?.role === 'founder' || profile?.role === 'seller' ? (
              <Link to="/dashboard/seller" className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500">
                + Tambah Produk Pertama
              </Link>
            ) : (
              <Link to="/login" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
                Login untuk Mulai
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div>
                <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                  {p.type === 'game_account' ? 'Akun Game (Rekber)' : 'Top-Up Instan'}
                </span>
                <h3 className="mt-2 font-semibold text-white">{p.title}</h3>
                <p className="text-xs text-slate-400">{p.game_title}</p>
                <p className="mt-2 line-clamp-2 text-xs text-slate-300">{p.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
                <span className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                  {formatRupiah(p.price)}
                </span>
                <button
                  onClick={() => {
                    setSelectedProduct(p);
                    setSelectedAdminId(null);
                  }}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Beli
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedProduct && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-800 bg-slate-950 p-6">
            <h2 className="text-lg font-bold text-white">Checkout: {selectedProduct.title}</h2>
            <p className="font-mono text-sm text-emerald-400">Harga Item: {formatRupiah(selectedProduct.price)}</p>

            {selectedProduct.type === 'game_account' && (
              <RekberAdminSelector
                itemPrice={selectedProduct.price}
                selectedAdminId={selectedAdminId}
                onSelect={setSelectedAdminId}
              />
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSelectedProduct(null)}
                className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-slate-200"
              >
                Batal
              </button>
              <button
                disabled={processing}
                onClick={handleCheckout}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {processing ? 'Memproses...' : 'Bayar via Payment Gateway'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
