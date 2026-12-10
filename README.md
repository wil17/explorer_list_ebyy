# Explorer List With Ebyy — Tahap 1 (Versi Serper.dev Tanpa Kartu)

Aplikasi web minimalis cerah untuk merencanakan destinasi jalan-jalan dan mencatat jejak kenangan berdua di **Kalimantan Selatan**.

## Cara Setup Cepat
1. Ekstrak folder ini ke `C:\laragon\www\explorer-list-ebyy`.
2. Jalankan `npm install`.
3. Buka **Supabase Dashboard -> SQL Editor**, tempel dan jalankan isi file `supabase/migrations/001_init_schema.sql`.
4. Di **Serper.dev**, klik menu **API keys** di sidebar kiri lalu salin API key kamu.
5. Salin `.env.example` menjadi `.env.local` lalu isi semua nilainya (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SERPER_API_KEY`, `APP_PASSCODE`, `APP_AUTH_SECRET`).
6. Jalankan `npm run dev` dan buka `http://localhost:3000`.
