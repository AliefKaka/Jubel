import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';

export function KycUploadForm() {
  const { profile, refreshProfile } = useAuthStore();
  const [requestedRole, setRequestedRole] = useState<'seller' | 'admin_rekber'>('seller');
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [idFile, setIdFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !idFile || !selfieFile) return;

    setLoading(true);
    try {
      const idPath = `${profile.id}/ktp-${Date.now()}-${idFile.name}`;
      const selfiePath = `${profile.id}/selfie-${Date.now()}-${selfieFile.name}`;

      const up1 = await supabase.storage.from('kyc-documents').upload(idPath, idFile);
      if (up1.error) throw up1.error;

      const up2 = await supabase.storage.from('kyc-documents').upload(selfiePath, selfieFile);
      if (up2.error) throw up2.error;

      const { error } = await supabase.from('kyc_verifications').insert({
        user_id: profile.id,
        requested_role: requestedRole,
        id_card_storage_path: idPath,
        selfie_storage_path: selfiePath,
        bank_name: bankName,
        bank_account_number: bankAccount,
        bank_account_holder: bankHolder,
      });
      if (error) throw error;

      await refreshProfile();
      alert('Pengajuan KYC berhasil dikirim. Menunggu peninjauan Pendiri.');
    } catch (err) {
      alert(`Gagal mengirim KYC: ${String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-lg space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <h2 className="text-lg font-semibold text-white">Verifikasi Identitas (KYC)</h2>
      <select
        value={requestedRole}
        onChange={(e) => setRequestedRole(e.target.value as 'seller' | 'admin_rekber')}
        className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700"
      >
        <option value="seller">Daftar sebagai Penjual (Seller)</option>
        <option value="admin_rekber">Daftar sebagai Admin Rekber</option>
      </select>
      <input
        required
        placeholder="Nama Bank (BCA / BRI / Mandiri / E-Wallet)"
        value={bankName}
        onChange={(e) => setBankName(e.target.value)}
        className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700"
      />
      <input
        required
        placeholder="Nomor Rekening"
        value={bankAccount}
        onChange={(e) => setBankAccount(e.target.value)}
        className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700"
      />
      <input
        required
        placeholder="Nama Pemilik Rekening"
        value={bankHolder}
        onChange={(e) => setBankHolder(e.target.value)}
        className="w-full rounded-lg bg-slate-950 p-2.5 text-sm ring-1 ring-slate-700"
      />
      <div className="space-y-1 text-xs text-slate-400">
        <label className="block">Foto KTP</label>
        <input type="file" accept="image/*" required onChange={(e) => setIdFile(e.target.files?.[0] ?? null)} />
      </div>
      <div className="space-y-1 text-xs text-slate-400">
        <label className="block">Foto Selfie + KTP</label>
        <input type="file" accept="image/*" required onChange={(e) => setSelfieFile(e.target.files?.[0] ?? null)} />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
      >
        {loading ? 'Mengunggah...' : 'Kirim Pengajuan KYC'}
      </button>
    </form>
  );
}
