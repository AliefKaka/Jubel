# AGENTS.md — Protokol Eksekusi AI & Pencegahan Modifikasi Liar

## 1. Otoritas & Hierarki Dokumen
Setiap agen AI yang menyunting repositori ini WAJIB membaca dan mematuhi urutan prioritas berikut sebelum menulis kode:
1. `SKILL.md` (Aturan domain, keamanan escrow, dan logika fee)
2. `AGENTS.md` (Batasan kerja agen, alur perubahan, dan daftar larangan)
3. `DESIGN.md` (Standar UI/UX, token warna, dan konsistensi komponen)

## 2. Larangan Keras (Hard Constraints)
- **DILARANG** menghapus, melemahkan, atau menonaktifkan Row Level Security (`DISABLE ROW LEVEL SECURITY`) pada tabel mana pun.
- **DILARANG** memindahkan logika pelepasan dana, kalkulasi fee final, atau verifikasi webhook ke sisi frontend React.
- **DILARANG** meletakkan `SUPABASE_SERVICE_ROLE_KEY`, `PAYMENT_GATEWAY_SERVER_KEY`, atau kredensial akun Pendiri di dalam direktori `src/`.
- **DILARANG** memodifikasi migrasi SQL yang sudah ter-deploy (`001_*`, `002_*`, `003_*`); setiap perubahan skema wajib berupa file migrasi baru berurutan (`004_*.sql`, dst.).
- **DILARANG** membiarkan Admin Rekber mengubah fee jika `is_locked_by_founder = TRUE`.
- **DILARANG** mengubah status `transactions` menjadi `completed` tanpa mengunci baris (`FOR UPDATE`) dan menutup `rekber_forums` terkait.

## 3. Daftar Periksa Wajib Sebelum Menyelesaikan Perubahan
1. Verifikasi seluruh tipe TypeScript di `src/types/database.ts` sinkron dengan skema SQL terbaru.
2. Pastikan setiap endpoint Edge Function melakukan validasi signature dan cek idempotensi.
3. Pastikan setiap penambahan fitur pada dashboard memeriksa `RoleGuard` (`founder`, `admin_rekber`, `seller`, `buyer`) serta status `kyc_status = 'verified'` bila relevan.
4. Pastikan tidak ada angka moneter bertipe `FLOAT`/`DOUBLE` (wajib `BIGINT`).

## 4. Konteks Akun Pendiri
- Akun Pendiri tunggal adalah **Alief Kaka** (`role = 'founder'`).
- Pendiri memiliki hak override penuh atas seluruh forum, resolusi sengketa, persetujuan KYC, dan penguncian/override fee Admin Rekber.
- Pembuatan akun awal hanya dilakukan melalui `supabase/seed/seed_founder.ts` di lingkungan server.
