import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatRupiah, previewRekberFee } from '../../lib/feeCalculator';
import type { RekberFeeConfig } from '../../types/database';

interface Props {
  itemPrice: number;
  selectedAdminId: string | null;
  onSelect: (adminId: string) => void;
}

export function RekberAdminSelector({ itemPrice, selectedAdminId, onSelect }: Props) {
  const [admins, setAdmins] = useState<RekberFeeConfig[]>([]);

  useEffect(() => {
    supabase
      .from('rekber_fee_configs')
      .select('*, profiles:admin_id(id, full_name, kyc_status)')
      .eq('is_available', true)
      .then(({ data }) => {
        if (data) setAdmins(data as unknown as RekberFeeConfig[]);
      });
  }, []);

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
        Pilih Admin Rekber
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {admins.map((cfg) => {
          const { fee, isFounderOverride } = previewRekberFee(cfg, itemPrice);
          const active = selectedAdminId === cfg.admin_id;
          return (
            <button
              key={cfg.admin_id}
              type="button"
              onClick={() => onSelect(cfg.admin_id)}
              className={`rounded-xl border p-3 text-left transition ${
                active
                  ? 'border-indigo-500 bg-indigo-500/10'
                  : 'border-slate-800 bg-slate-900 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">
                  {cfg.profiles?.full_name ?? 'Admin Rekber'}
                </span>
                <span className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                  {formatRupiah(fee)}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                <span>Model: {cfg.fee_type.toUpperCase()}</span>
                {isFounderOverride && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                    Tarif Ditetapkan Pendiri
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
