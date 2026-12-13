import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { RekberFeeConfig } from '../../types/database';

interface KycRow {
  id: string;
  user_id: string;
  requested_role: string;
  bank_name: string;
  bank_account_number: string;
  status: string;
}

export function FounderDashboard() {
  const [kycList, setKycList] = useState<KycRow[]>([]);
  const [feeConfigs, setFeeConfigs] = useState<RekberFeeConfig[]>([]);

  const loadData = async () => {
    const [kycRes, feeRes] = await Promise.all([
      supabase.from('kyc_verifications').select('*').eq('status', 'pending'),
      supabase.from('rekber_fee_configs').select('*, profiles:admin_id(id, full_name, kyc_status)'),
    ]);
    if (kycRes.data) setKycList(kycRes.data as KycRow[]);
    if (feeRes.data) setFeeConfigs(feeRes.data as unknown as RekberFeeConfig[]);
  };

  useEffect(() => {
    loadData();
  }, []);

  const reviewKyc = async (kycId: string, approve: boolean) => {
    const { error } = await supabase.rpc('founder_review_kyc', {
      p_kyc_id: kycId,
      p_approve: approve,
      p_notes: approve ? 'Disetujui Pendiri' : 'Dokumen tidak sesuai',
    });
    if (error) alert(error.message);
    else loadData();
  };

  const overrideAdminFee = async (adminId: string) => {
    const flatInput = window.prompt('Masukkan Override Fee Flat (Rp), kosongkan untuk hapus override:', '15000');
    const overrideFlat = flatInput && flatInput.trim() !== '' ? Number(flatInput) : null;
    const lock = window.confirm('Kunci agar Admin Rekber tidak bisa mengubah tarif ini?');

    const { error } = await supabase.rpc('founder_set_admin_fee_override', {
      p_admin_id: adminId,
      p_override_flat: overrideFlat,
      p_override_percent: null,
      p_lock_admin: lock,
    });
    if (error) alert(error.message);
    else loadData();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <h1 className="text-2xl font-bold text-amber-400">Founder Control Panel — Alief Kaka</h1>

      <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-base font-semibold text-white">Antrean Verifikasi KYC</h2>
        {kycList.length === 0 && <p className="text-xs text-slate-400">Tidak ada pengajuan KYC tertunda.</p>}
        {kycList.map((k) => (
          <div key={k.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm">
            <div>
              <p className="font-medium text-white">Peran diminta: {k.requested_role}</p>
              <p className="text-xs text-slate-400">{k.bank_name} — {k.bank_account_number}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => reviewKyc(k.id, true)} className="rounded bg-emerald-600 px-3 py-1 text-xs text-white">Setujui</button>
              <button onClick={() => reviewKyc(k.id, false)} className="rounded bg-rose-600 px-3 py-1 text-xs text-white">Tolak</button>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-base font-semibold text-white">Kontrol Manual Fee Admin Rekber</h2>
        {feeConfigs.map((f) => (
          <div key={f.admin_id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm">
            <div>
              <p className="font-medium text-white">{f.profiles?.full_name ?? f.admin_id}</p>
              <p className="font-mono text-xs text-slate-400">
                Flat: Rp{f.flat_amount.toLocaleString('id-ID')} | Override Pendiri: {f.founder_override_flat ?? '-'} | Terkunci: {f.is_locked_by_founder ? 'YA' : 'TIDAK'}
              </p>
            </div>
            <button
              onClick={() => overrideAdminFee(f.admin_id)}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
            >
              Override / Kunci Fee
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
