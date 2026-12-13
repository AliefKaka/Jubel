# RekberGame — Marketplace Akun & Top-Up Game Berbasis Supabase

Arsitektur marketplace game multi-peran dengan forum rekber otomatis, kustomisasi fee dinamis oleh Admin Rekber, override manual oleh Pendiri (Alief Kaka), verifikasi KYC, dan pelepasan dana atomik berbasis konfirmasi pembeli.

## Dokumen Wajib AI & Developer
- `SKILL.md` — Aturan arsitektur, escrow, ledger, dan keamanan.
- `AGENTS.md` — Larangan keras & checklist modifikasi kode untuk agen AI.
- `DESIGN.md` — Standar warna, tipografi, dan pola antarmuka.

## Ringkasan Setup Cepat
1. Salin `.env.example` menjadi `.env` dan isi kredensial Supabase & Midtrans.
2. Jalankan migrasi SQL berurutan di Supabase (`001`, `002`, `003`).
3. Jalankan `npm install` lalu `npm run seed:founder` untuk membuat akun Pendiri.
4. Deploy Edge Functions `create-payment` dan `payment-webhook` ke Supabase.
5. Jalankan `npm run dev` untuk pengembangan lokal atau deploy ke Vercel.
