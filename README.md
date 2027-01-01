# LinguaQuest

Platform belajar bahasa Inggris bergaya pixel game menggunakan Express dan Node.js.

## Menjalankan aplikasi

Gunakan Node.js 18 atau lebih baru dan npm.

```powershell
npm install
npm start
```

Buka [http://127.0.0.1:8080](http://127.0.0.1:8080). Untuk memuat ulang server saat kode berubah, gunakan `npm run dev`.

## Alur pembelajar

1. Buat nickname unik dan pilih tingkat awal yang sesuai.
2. Pilih minimal satu minat untuk mendapatkan rekomendasi quest.
3. Selesaikan tiga quest pada satu tingkat dengan minimal dua jawaban benar per quest untuk membuka tingkat berikutnya.
4. Kumpulkan XP dari quest, mini game, dan simulasi tes. Pengulangan hanya menambah XP jika skor terbaik meningkat.

Tingkat tersedia dari Beginner (A1–A2), Intermediate (B1), Upper intermediate (B2), hingga Advanced (C1–C2). Pemilihan awal dilakukan sendiri dan bukan hasil asesmen CEFR resmi.

Profil dan progres tersimpan di `var/learners.json`. Satu browser menyimpan satu explorer; server menolak pendaftaran kedua dari ID browser yang sama dan memulihkan profil saat aplikasi dibuka kembali. Menghapus data situs atau memakai browser lain membuat ID browser baru, jadi mekanisme ini mencegah pembuatan berulang dari alur normal tetapi bukan verifikasi identitas. Leaderboard menampilkan nickname dan XP dari penyimpanan server. Gunakan variabel lingkungan `LEARNER_DATA_DIR` untuk lokasi penyimpanan lain dan `PORT` untuk port lain. Saat hosting, arahkan `LEARNER_DATA_DIR` ke volume persisten agar profil tidak hilang saat aplikasi dimulai ulang.

## Fitur

- Lanskap pixel orisinal, navigasi responsif, dan jalur belajar empat tingkat.
- Dua belas quest dengan 24 case mission nyata yang berganti saat quest dimainkan ulang. Rekomendasi menampilkan misi yang cocok dengan minat pilihan pembelajar dan level aktif.
- Halaman Case Missions menampilkan semua skenario dengan filter level dan minat; setiap kartu dapat membuka case yang dipilih.
- Tujuh simulasi dengan 10 soal masing-masing: empat tes level dan latihan TOEIC, TOEFL, IELTS; tiap tes memadukan pilihan ganda dengan soal jawaban ketik dan memiliki batas waktu yang disesuaikan.
- Mini-game Answer Portal di tiap sesi belajar, latihan TOEIC, TOEFL, dan IELTS, serta Grammar Lab.
- Sambutan pembuka dengan tombol lanjut, partikel dan ornamen bergerak, serta pilihan tema terang atau gelap.
- Tombol Continue membuka portal pixel orisinal selama beberapa saat, lalu membawa pembelajar baru langsung ke wizard akun, level, dan minat; animasi mengikuti pengaturan reduced motion perangkat.
- Materi 12 tenses dari foundation hingga advanced dengan lima soal latihan masing-masing, dan mock test untuk tiap tingkat belajar. Setiap sesi tense mengarahkan pembelajar ke Answer Portal setelah soal selesai.
- Setiap quest, latihan tense, dan mock test ditutup dengan Answer Portal: permainan mencocokkan soal sesi tadi dengan jawaban yang benar dan memberi XP bonus untuk pasangan yang ditemukan pada percobaan pertama. Tidak ada halaman mini-game terpisah.
- Event harian berganti setiap tengah malam UTC dengan hitung mundur.
- Akses tes diperiksa di antarmuka dan API. Beginner membuka tes Beginner, Intermediate membuka tes sampai TOEIC, Upper intermediate membuka TOEFL, dan IELTS terbuka pada Advanced.
- Listening menggunakan speech synthesis browser. Speaking dan writing dinilai mandiri.

Simulasi merupakan latihan singkat bergaya tes internasional. Skor dan koreksi tata bahasa perlu ditinjau sesuai konteks.

## Pengujian

```powershell
npm test
```

Tes mencakup bank soal, penilaian, koreksi tata bahasa, API Express, nickname, penyimpanan progres, dan leaderboard. Tes penyimpanan memakai direktori sementara terpisah.

## Struktur

- `server.cjs` — aplikasi dan rute Express.
- `src/learner-store.cjs` — penyimpanan profil dan progres.
- `index.html`, `assets/` — antarmuka dan ilustrasi.
- `data/` — materi, permainan, dan aturan tata bahasa.
- `tests/` — pengujian otomatis.

File PHP dan `preview-server.cjs` merupakan sisa implementasi awal. Aplikasi terbaru dijalankan melalui Express.
