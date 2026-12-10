# Explorer List With Ebyy — Tahap 2 & 3

## Yang Baru di Tahap 2 & 3
- **Filter Pintar & Pencarian**: Filter Status (`Wishlist` / `Terlaksana`), Kategori, 13 Kab/Kota Kalsel, pencarian teks, dan urutkan berdasarkan **Terdekat**, **Terbaru**, atau **A–Z**.
- **Modal Detail & Galeri Foto**: Klik kartu tempat untuk menggeser semua foto hasil cache, ubah status, edit kategori/wilayah/catatan, atau hapus tempat.
- **Peta Interaktif Kalimantan Selatan** (`Leaflet` + basemap cerah CartoDB Voyager): Pin beda warna (*Amber* Wishlist vs *Emerald* Terlaksana), popup foto, tombol fokus Kalsel, dan deteksi posisi GPS.
- **Estimasi Jarak & Rute Google Maps**: Jarak otomatis dari GPS perangkat (fallback pusat Banjarmasin) + tombol 1-klik buka rute di Google Maps.

## Cara Update Proyekmu
1. Ekstrak isi arsip ini ke folder proyek `explorer-list-ebyy` dan timpa file yang sama (file `.env.local` milikmu tidak ikut tertimpa).
2. Jalankan `npm install` (untuk memasang paket `leaflet` dan `@types/leaflet`).
3. Jalankan `npm run dev` untuk cek lokal, lalu `git add .`, `git commit -m "Tahap 2 & 3: Filter, Modal Detail, Peta Kalsel"`, dan `git push` ke GitHub agar Vercel otomatis deploy.
