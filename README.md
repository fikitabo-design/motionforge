# MotionForge

MotionForge adalah studio web untuk membuat motion graphic dari preset atau prompt, meninjau animasi, mengedit scene, lalu mengekspornya sebagai video.

## Persyaratan

- Node.js `^20.19.0` atau `>=22.12.0`
- npm
- Browser modern. Ekspor MP4 memerlukan dukungan WebCodecs dan encoder AVC/H.264; jika tidak tersedia, aplikasi mencoba ekspor WebM melalui MediaRecorder.

## Menjalankan aplikasi

Di Windows PowerShell, dari folder proyek:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Buka [http://localhost:5173](http://localhost:5173). Perintah `npm run dev` menjalankan frontend Vite dan API Express. API berjalan pada port `3001` secara default.

### Mengaktifkan AI

Tanpa konfigurasi provider, aplikasi otomatis memakai **Mode Demo Offline**. Demo cocok untuk mencoba alur kerja, tetapi hasilnya simulasi berbasis aturan—bukan generasi AI bebas.

Untuk memakai Gemini, isi `.env`:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=isi_api_key_anda
GEMINI_MODEL=gemini-2.5-flash
```

Simpan `.env`, lalu mulai ulang server. Jangan membagikan atau memasukkan API key ke source control.

Sebagai alternatif, provider Ollama dapat dipilih melalui `.env`:

```env
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5-coder:3b
```

Pastikan Ollama berjalan dan model yang dipilih sudah tersedia secara lokal. MotionForge memakai JSON terstruktur, temperature 0.2, context 4096, output maksimal 1536 token, dan menjaga model tetap hangat selama 10 menit. Bila koneksi Ollama terputus, generasi otomatis beralih ke Mock Demo dan memberi tahu pengguna; kesalahan model/API lainnya tetap ditampilkan.

## Cara menggunakan

### Membuat animasi dari prompt

1. Pada panel kiri, pilih tab **Buat (AI)**.
2. Tulis deskripsi minimal 3 karakter. Contoh: `logo reveal minimalis warna hijau, 4 detik, 1:1`.
3. Atur rasio, durasi, FPS, palet warna, dan font. Pilihan FPS yang tersedia adalah 24, 30, dan 60.
4. Aktifkan **Mode Demo Offline** untuk mencoba tanpa API key, atau gunakan provider AI yang sudah dikonfigurasi.
5. Klik **Generate**. Hasilnya akan dimuat ke preview dan otomatis masuk ke riwayat proyek lokal.

Klik **Variasi** untuk membuat alternatif gaya dari prompt, atau gunakan **Perbaiki Scene Aktif** untuk meminta perubahan pada scene yang sedang terbuka. Anda juga dapat memilih contoh prompt cepat di bawah formulir.

### Memakai preset dan mengedit scene

- Buka tab **Preset** di panel kiri untuk memilih scene siap pakai.
- Area tengah menyediakan preview, play/pause, loop, kecepatan, langkah per frame, scrub waktu, dan pilihan rasio.
- Panel kanan menyediakan **Edit Cepat**, daftar elemen/layer, pengaturan easing dan durasi animasi utama, serta **Editor JSON**.
- Pada Editor JSON, klik **Terapkan Perubahan JSON** untuk memvalidasi dan menerapkan perubahan.
- Klik **Brand Kit** di bilah atas untuk mengatur identitas brand dan, bila diinginkan, menerapkannya ke scene aktif.

### Menyimpan, membuka, dan membuat backup

- Klik **Simpan** untuk menyimpan scene ke riwayat proyek.
- Klik **Jadikan Template** untuk menyimpan scene sebagai template internal.
- Buka tab **Riwayat** untuk membuka, menduplikasi, atau menghapus proyek dan template.
- Di tab **Riwayat**, gunakan **Ekspor Backup** atau **Impor Backup** untuk memindahkan data proyek dan template melalui file JSON.

Data proyek, template, dan Brand Kit disimpan di IndexedDB pada browser/perangkat ini. Data tidak otomatis tersinkron ke cloud. Ekspor backup secara berkala jika data perlu dipindahkan atau dicadangkan.

### Mengekspor video

1. Pilih atau buat scene, lalu pastikan preview dan pengaturannya sudah sesuai.
2. Klik **Ekspor Video** di bilah atas.
3. Pantau persentase progres. Klik **Batal** untuk menghentikan ekspor.
4. Setelah selesai, browser akan mengunduh file video.

Ekspor merender scene pada ukuran output terpisah dari ukuran preview:

| Rasio | Resolusi ekspor |
| --- | ---: |
| 16:9 | 1920 × 1080 |
| 9:16 | 1080 × 1920 |
| 1:1 | 1080 × 1080 |
| 4:5 | 1080 × 1350 |

MP4 menggunakan WebCodecs dengan encoder AVC/H.264. Jika dukungan tersebut tidak tersedia, aplikasi mencoba membuat WebM memakai MediaRecorder. Fallback MediaRecorder berjalan mendekati waktu nyata dan performa perangkat/browser dapat memengaruhi kelancaran frame; aplikasi tidak dapat menjamin fallback ini bebas frame drop. Ekspor GIF belum tersedia.

Untuk menyimpan spesifikasi scene alih-alih video, gunakan tombol **.json** di bilah atas.

## Perintah pengembangan

```powershell
npm run dev
npm test
npm run lint
npm run build
```

## Batasan saat ini

- Mode Demo Offline menghasilkan variasi berdasarkan aturan sederhana; gunakan Gemini atau Ollama untuk generasi AI.
- MP4/WebM berisi video tanpa alur audio.
- Ekspor video memerlukan sumber daya browser/perangkat dan dapat memakan waktu, khususnya pada resolusi tinggi atau FPS besar.
- Dukungan codec berbeda antar browser. Jika MP4 tidak tersedia, aplikasi mencoba WebM; GIF belum didukung.
