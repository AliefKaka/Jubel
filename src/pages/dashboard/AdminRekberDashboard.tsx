import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';
import type { FeeModel, RekberFeeConfig } from '../../types/database';

export function AdminRekberDashboard() {
  const { profile } = useAuthStore();
  const [cfg, setCfg] = useState<RekberFeeConfig | null>(null);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from('rekber_fee_configs')
      .select('*')
      .eq('admin_id', profile.id)
      .single()
      .then(({ data }) => {
        if (data) setCfg(data as RekberFeeConfig);
      });
  }, [profile]);

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfg || !profile) return;
    const { error } = await supabase
      .from('rekber_fee_configs')
      .update({
        fee_type: cfg.fee_type,
        flat_amount: cfg.flat_amount,
        percent_rate: cfg.percent_rate,
        min_fee: cfg.min_fee,
        max_fee: cfg.max_fee,
        is_available: cfg.is_available,
      })
      .eq('admin_id', profile.id);

    if (error) alert(`Gagal menyimpan: ${error.message}`);
    else alert('Konfigurasi fee mandiri berhasil diperbarui.');
  };

  if (!cfg) return <div className="p-6 text-sm text-slate-400">Memuat konfigurasi fee Admin Rekber...</div>;

  return (
    <div className="mx-auto max-w-xl p-6">
      <form onSubmit={saveConfig} className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h1 className="text-lg font-bold text-white">Kustomisasi Fee Admin Rekber</h1>
        {cfg.is_locked_by_founder && (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            Tarif Anda sedang dikunci/di-override oleh Pendiri. Anda tidak dapat mengubah nilai fee saat ini.
          </p>
        )}

        <select
          disabled={cfg.is_locked_by_founder}
          value={cfg.fee_type}
          onChange={(e) => setCfg({ ...cfg, fee_type: e.target.value as FeeModel })}
          className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700 disabled:opacity-50"
        >
          <option value="flat">Flat (Nominal Tetap)</option>
          <option value="percent">Persentase (%)</option>
          <option value="hybrid">Hybrid (Flat + Persentase)</option>
        </select>

        <input
          type="number"
          disabled={cfg.is_locked_by_founder}
          value={cfg.flat_amount}
          onChange={(e) => setCfg({ ...cfg, flat_amount: Number(e.target.value) })}
          placeholder="Nominal Flat (Rp)"
          className="w-full rounded-lg bg-slate-950 p-2.5 font-mono text-sm ring-1 ring-slate-700 disabled:opacity-50"
        />

        <input
          type="number"
          step="0.1"
          disabled={cfg.is_locked_by_founder}
          value={cfg.percent_rate}
          onChange={(e) => setCfg({ ...cfg, percent_rate: Number(e.target.value) })}
          placeholder="Persentase (%)"
          className="w-full rounded-lg bg-slate-950 p-2.5 font-mono text-sm ring-1 ring-slate-700 disabled:opacity-50"
        />

        <button
          disabled={cfg.is_locked_by_founder}
          className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          Simpan Tarif Fee
        </button>
      </form>
    </div>
  );
}
