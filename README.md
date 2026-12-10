# Explorer List With Ebyy — Tahap 4 (Lengkap)

## Yang Ditambahkan & Diperbaiki di Tahap 4
- **Perbaikan Peta Kalsel**: Basemap CARTO diganti ke **OpenStreetMap** + tombol switch **Satelit (Esri)** yang 100% gratis tanpa API key.
- **Perbaikan Storage & Input Manual**: Hapus tempat otomatis membersihkan foto di Supabase Storage (`place-photos` & `memory-photos`), pesan duplikat ramah pengguna, serta mode **Input Manual** dan tombol **+ Foto** di modal detail.
- **Progress 13 Kab/Kota Kalsel**: Pelacak persentase wilayah, kartu checklist per Kab/Kota, dan 6 *Explorer Badge* bertema Kalimantan Selatan.
- **Mode Kenangan (Polaroid & Jurnal)**: Form tanggal kunjungan, rating Wili & Ebyy, catatan jurnal, kompresi foto otomatis di browser, dan galeri kartu bergaya Polaroid di tab **Kenangan**.
- **Siap PWA**: Dilengkapi `manifest.webmanifest` dan ikon aplikasi untuk dipasang di layar utama HP (*Add to Home Screen*).

## Cara Update
1. Ekstrak dan timpa seluruh file ke folder proyek `explorer-list-ebyy` (`.env.local` tetap aman).
2. Tidak ada dependency npm baru—langsung jalankan `npm run build` untuk verifikasi atau `git add . && git commit -m "Tahap 4 selesai" && git push` agar Vercel deploy otomatis.
