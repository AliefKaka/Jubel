# DESIGN.md — Sistem Desain & Standar Antarmuka Marketplace Game

## 1. Arah Visual
- **Tema Utama**: Dark-first gaming fintech (kontras tinggi, bersih, kredibel untuk transaksi bernilai besar).
- **Prioritas Informasi**: Kejelasan status escrow, transparansi rincian harga + fee rekber + fee platform, dan pemisahan tegas antara transaksi **Aktif** dan **Tertutup**.

## 2. Token Warna Semantik (Tailwind CSS)
- **Latar Utama**: `bg-slate-950` (`#020617`)
- **Permukaan Kartu / Panel**: `bg-slate-900` (`#0f172a`) dengan border `border-slate-800`
- **Aksi Primer (Checkout / Kirim)**: `bg-indigo-600` hover `bg-indigo-500`
- **Status Escrow Aktif / Konfirmasi Selesai**: `emerald-500` / `emerald-600`
- **Peringatan / Pesan Sistem Forum / Sengketa**: `amber-500`
- **Bahaya / Refund / Kunci Pendiri**: `rose-600`
- **Status Tertutup / Arsip**: `slate-700` dengan teks `text-slate-300`

## 3. Tipografi & Format Angka
- **Font UI**: `Inter` atau `Plus Jakarta Sans` (sans-serif bersih).
- **Angka Nominal & Kode Order**: WAJIB menggunakan `font-mono tabular-nums` agar nominal Rupiah (`Rp1.250.000`) dan kode transaksi sejajar rapi di tabel dan kartu checkout.

## 4. Pola Komponen Wajib
1. **Kartu Pemilihan Admin Rekber**: Menampilkan nama admin, badge verifikasi, model fee (`Flat` / `Persen` / `Hybrid`), dan estimasi total fee secara real-time. Menampilkan badge `Tarif Ditetapkan Pendiri` apabila `founder_override_*` aktif.
2. **Ruang Forum Rekber**: Header lengket menampilkan kode transaksi, nominal escrow, dan pill status (`AKTIF` / `TERTUTUP`). Tombol **Konfirmasi Selesai & Lepaskan Dana** hanya dirender untuk `buyer_id`, berwarna `emerald-600`, dengan dialog konfirmasi ganda.
3. **Riwayat Transaksi**: Dipisahkan dalam dua tab utama: **Transaksi Aktif** (`pending_payment`, `paid_in_escrow`, `in_progress`, `disputed`) dan **Riwayat Tertutup** (`completed`, `refunded`, `cancelled`).
4. **Panel Kontrol Pendiri**: Approval KYC, Override & Lock Fee Admin Rekber, serta Resolusi Sengketa (`Force Release` / `Force Refund`) dengan kolom alasan wajib diisi.
