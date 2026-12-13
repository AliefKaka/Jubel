import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';
import { formatRupiah } from '../../lib/feeCalculator';
import type { Transaction } from '../../types/database';

const ACTIVE_STATUSES = ['pending_payment', 'paid_in_escrow', 'in_progress', 'disputed'];

export function BuyerDashboard() {
  const { profile } = useAuthStore();
  const [tab, setTab] = useState<'active' | 'closed'>('active');
  const [txs, setTxs] = useState<Transaction[]>([]);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from('transactions')
      .select('*')
      .or(`buyer_id.eq.${profile.id},seller_id.eq.${profile.id},rekber_admin_id.eq.${profile.id}`)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setTxs(data as Transaction[]);
      });
  }, [profile]);

  const filtered = txs.filter((t) =>
    tab === 'active' ? ACTIVE_STATUSES.includes(t.status) : !ACTIVE_STATUSES.includes(t.status)
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-white">Riwayat Transaksi</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setTab('active')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${tab === 'active' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            Aktif
          </button>
          <button
            onClick={() => setTab('closed')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${tab === 'closed' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            Tertutup
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div>
              <p className="font-mono text-sm font-semibold text-white">{t.order_code}</p>
              <p className="text-xs text-slate-400">Status: {t.status.toUpperCase()}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-sm text-emerald-400 tabular-nums">{formatRupiah(t.total_payable)}</span>
              {t.product_type === 'game_account' && t.status !== 'pending_payment' && (
                <Link
                  to={`/forum/${t.id}`}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Buka Forum
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
