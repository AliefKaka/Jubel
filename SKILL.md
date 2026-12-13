---
name: game-marketplace-rekber-architecture
description: Standar teknis mutlak untuk pengembangan, pemeliharaan, dan audit keamanan marketplace game berbasis Supabase dengan sistem rekber otomatis, fee dinamis, dan kontrol manual Pendiri.
---

# SKILL: Arsitektur & Keamanan Marketplace Game Rekber

## 1. Prinsip Kompas Wajib
1. **Integritas Transaksi Berbasis Konfirmasi Pembeli**: Pelepasan dana escrow normal HANYA boleh dipicu oleh RPC `confirm_transaction_by_buyer` yang diverifikasi terhadap `auth.uid() = transactions.buyer_id`.
2. **Kustomisasi Fee Dinamis dengan Prioritas Pendiri**: Admin Rekber dapat mengatur tarif (`flat`, `percent`, `hybrid`) selama `is_locked_by_founder = FALSE`. Jika Pendiri mengisi `founder_override_flat` atau `founder_override_percent`, nilai Pendiri selalu menang.
3. **Kepatuhan Skema Tanpa Halusinasi**: Dilarang membuat tabel, kolom, atau RPC fiktif di luar migrasi SQL resmi di `supabase/migrations/`.

## 2. Aturan Manipulasi Saldo & Ledger
- Dilarang keras mengubah kolom `profiles.balance` langsung dari klien React.
- Setiap perubahan saldo WAJIB dieksekusi dalam transaksi PostgreSQL (`SECURITY DEFINER` RPC) dengan `SELECT ... FOR UPDATE` pada tabel `transactions`.
- Setiap mutasi saldo WAJIB menulis baris audit baru di `public.ledger_entries` (append-only, tidak boleh di-`UPDATE` atau di-`DELETE`).

## 3. Siklus Hidup Forum Rekber
- Forum dibuat otomatis oleh Edge Function `payment-webhook` hanya ketika pembayaran valid (`settlement`/`capture`) dan `product_type = 'game_account'`.
- Saat `confirm_transaction_by_buyer` atau `founder_resolve_dispute` sukses, status `rekber_forums` WAJIB berubah menjadi `closed` dalam transaksi database yang sama.
- RLS `messages_participants_insert_active_only` menjamin tidak ada pesan baru dapat dikirim setelah forum berstatus `closed`.

## 4. Verifikasi Identitas (KYC)
- Dokumen KTP dan selfie WAJIB disimpan di Supabase Storage bucket privat (`kyc-documents`), bukan bucket publik.
- Akses baca dokumen hanya menggunakan `createSignedUrl` berdurasi singkat (maksimal 300 detik) oleh pemilik dokumen atau `founder`.
