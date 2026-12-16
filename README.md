# MotionForge — AI Carousel Studio

MotionForge adalah studio web untuk membuat carousel edukatif dari naskah, mengedit setiap slide secara langsung, mempreview animasi, dan mengekspor seluruh slide sebagai video MP4 dalam satu paket ZIP.

## Persyaratan

- Node.js `^20.19.0` atau `>=22.12.0`
- npm
- Browser modern dengan dukungan WebCodecs dan encoder H.264 untuk ekspor MP4. Chrome atau Edge versi terbaru direkomendasikan.

## Menjalankan

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Buka `http://localhost:5173`. API berjalan di `http://localhost:3001`.

Tanpa Ollama, aplikasi otomatis memakai generator mock lokal. Untuk menggunakan Ollama:

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5-coder:3b
```

## Alur Utama

1. Masukkan naskah/topik dan pilih jumlah slide serta rasio.
2. Atur brand, karakter, warna, font, dan audio.
3. Generate carousel melalui Ollama atau fallback mock.
4. Edit headline, body, badge, dan keyword slide aktif langsung dari panel Quick Editor.
5. Preview, putar, jeda, mute, atau scrub timeline.
6. Tambah atau hapus slide, lalu reset draft bila ingin kembali ke contoh awal.
7. Ekspor seluruh slide sebagai ZIP MP4, termasuk versi tanpa suara bila diaktifkan.
8. Batalkan ekspor kapan saja saat proses encoding berjalan.
9. Bila server tidak tersedia, aplikasi otomatis membuat carousel langsung di browser.
10. Pasang aplikasi melalui Add to Home Screen untuk membuka kembali dalam mode offline.

Draft, Brand Kit, karakter, dan pengaturan terakhir disimpan otomatis ke `localStorage`. Logo dan maskot dikompres otomatis maksimal 512×512 px sebelum disimpan.

## Perintah

```powershell
npm run dev
npm test
npm run lint
npm run build
npm run preview
```

## Struktur

- `src/App.tsx` — UI dan state studio.
- `src/schema/carousel.ts` — schema Zod proyek carousel.
- `src/engine/renderer.ts` — rendering Canvas 2D.
- `src/engine/audioSynth.ts` — audio sintetis.
- `src/engine/exporter.ts` — encoding WebCodecs dan paket ZIP.
- `src/engine/localSplitter.ts` — pemecahan naskah offline tanpa server.
- `server/index.ts` — API Express.
- `server/providers/carousel.ts` — generasi Ollama, validasi, dan fallback mock.

## Batasan

- Ekspor MP4 memerlukan WebCodecs dan H.264.
- Audio hasil ekspor bersifat sintetis dan tidak memakai aset eksternal.
- Draft tersimpan lokal pada browser dan tidak tersinkron ke cloud.
- Ekspor dapat dibatalkan, tetapi proses kompresi ZIP akhir tidak dapat dihentikan setelah encoding selesai.
- PWA menyimpan aset aplikasi setelah kunjungan pertama; generasi offline memakai splitter lokal dan tidak memerlukan API.
