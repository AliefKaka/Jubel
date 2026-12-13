import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { formatRupiah } from '../lib/feeCalculator';
import { RekberAdminSelector } from '../components/rekber/RekberAdminSelector';
import type { Product } from '../types/database';

export function MarketplacePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedAdminId, setSelectedAdminId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    supabase
      .from('products')
      .select('*')
      .eq('is_active', true)
      .gt('stock', 0)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setProducts(data as Product[]);
      });
  }, []);

  const handleCheckout = async () => {
    if (!selectedProduct) return;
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
      <div>
        <h1 className="text-2xl font-bold text-white">Marketplace Akun & Top-Up Game</h1>
        <p className="text-sm text-slate-400">Transaksi akun game dilindungi Forum Rekber Otomatis berbasis konfirmasi pembeli.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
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
