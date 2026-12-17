# MotionForge

MotionForge adalah studio web untuk mengubah naskah atau topik menjadi carousel video yang siap dibagikan. Aplikasi bekerja langsung di browser dan tetap dapat menghasilkan carousel ketika Ollama tidak tersedia.

## Fitur Utama

- **Smart Motion Generator** untuk membuat 3–12 slide dalam rasio `9:16` atau `16:9`.
- **5 variasi layout**: `classic`, `split_card`, `minimal_quote`, `stat_focus`, dan `checklist`.
- **19 ikon kontekstual** berbasis Canvas 2D untuk topik edukasi, bisnis, dan kreatif.
- **Mode Offline fallback** yang langsung menyusun carousel di browser bila API atau Ollama tidak tersedia.
- Quick Editor untuk mengubah teks, layout, ikon, brand, maskot, warna, dan audio secara real-time.
- Preview animasi dengan kontrol pemutaran, timeline, mute, dan pemilihan mood.
- Ekspor paket **ZIP berisi video MP4** dengan opsi versi tanpa suara dan pembatalan ekspor.
- Penyimpanan draft lokal melalui `localStorage`; aset gambar dikompres hingga maksimal `512 × 512`.

## Prasyarat

- Node.js `^22.12.0`, `^24.0.0`, atau `>=26.0.0`
- npm
- Browser modern dengan dukungan WebCodecs/H.264 untuk ekspor MP4. Chrome atau Edge stabil terbaru direkomendasikan.
- Ollama **bersifat opsional**. Tanpa Ollama, MotionForge tetap menghasilkan carousel melalui Mode Offline.

## Instalasi

1. Masuk ke folder proyek:

```powershell
cd D:\motionforge
```

2. Pasang dependensi:

```powershell
npm install
```

3. Buat konfigurasi lokal dari contoh:

```powershell
Copy-Item .env.example .env
```

4. Jalankan aplikasi:

```powershell
npm run dev
```

5. Buka `http://localhost:5173`. API Express berjalan di `http://localhost:3001`.

### Konfigurasi Ollama Opsional

Jika ingin menggunakan Ollama, pastikan Ollama sedang berjalan dan model sudah terpasang:

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen3.5:4b
PORT=3001
```

Ganti `OLLAMA_MODEL` dengan nama model yang benar-benar terpasang. Jika Ollama tidak tersedia, aplikasi otomatis memakai Mode Offline tanpa perlu mengubah konfigurasi.

## Build Produksi

```powershell
npm run build
```

Hasil build produksi akan tersedia pada folder `dist/`.

## Perintah Pengembangan

```powershell
npm run dev
npm run lint
npm test
npm run build
```

## Troubleshooting

### Port 3001 atau 5173 sudah digunakan

Hentikan proses yang memakai port tersebut, atau ubah `PORT` pada `.env`. Jika mengubah `PORT`, sesuaikan target proxy pada `vite.config.ts`.

### Ollama lambat atau tidak merespons

- Pastikan Ollama aktif dan model pada `OLLAMA_MODEL` sudah terpasang.
- Periksa `OLLAMA_BASE_URL` pada `.env`.
- Model CPU dapat membutuhkan waktu lebih lama. MotionForge tetap dapat melanjutkan melalui Mode Offline bila request tidak selesai.

### Ekspor MP4 gagal

- Gunakan Chrome atau Edge versi stabil terbaru.
- Pastikan browser mendukung WebCodecs dan encoder H.264.
- Jangan menutup tab selama proses rendering.

## Batasan

- Ekspor MP4 memerlukan dukungan WebCodecs/H.264 pada browser.
- Audio hasil ekspor dibuat secara sintetis dan tidak memakai aset audio eksternal.
- Draft tetap tersimpan lokal pada browser dan tidak disinkronkan ke cloud.
- Mode Offline menghasilkan carousel langsung di browser dan tidak membutuhkan Ollama atau API.
