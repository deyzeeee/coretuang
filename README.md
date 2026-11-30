# CoretUang — Buku Kas Sketsa (Offline-First Finance PWA)

Aplikasi **Progressive Web App (PWA)** pencatat keuangan pribadi bergaya **buku catatan sketsa (Hand-Drawn / Sketchbook)** dengan pendekatan **Zero Backend Database** — cepat, ringan, bisa dipasang di HP maupun Desktop, serta tetap berjalan penuh tanpa koneksi internet.

**Demo Langsung:** [https://coretuang.vercel.app](https://coretuang.vercel.app)

---

## Tampilan Aplikasi

| Tema Alam (Tunas & Jamur) | Tema Kertas Hangat |
| :---: | :---: |
| ![Beranda Tema Alam](./docs/screenshots/beranda-alam.png) | ![Beranda Tema Kertas](./docs/screenshots/beranda-kucing.png) |

---

## Fitur Utama

- **Offline-First & Installable PWA**: Seluruh data transaksi, kategori, dan dompet disimpan langsung di perangkat menggunakan **IndexedDB** sehingga responsif (`< 5ms`) dan tetap berfungsi saat offline.
- **4 Tema Ilustrasi Buku Sketsa**: Pilihan suasana kertas bermotif dan maskot garis tangan (**Kucing**, **Alam**, **Laut**, **Hutan**) lengkap dengan selotip kertas (*washi tape*), emblem header, dan grafik arsiran pensil interaktif (`Rough.js`).
- **Dompet Kustom & Transfer Antar-Dompet**: Tambah/atur banyak dompet (`Tunai`, `QRIS / E-Wallet`, `Bank`, `Tabungan`), lengkap dengan alur visual **Pindah Saldo (`Dari ──▶ Ke`)** serta pencatatan **Biaya Admin** otomatis tanpa mengacaukan porsi pengeluaran belanja bulanan.
- **AI Client-Side / BYOK (Gemini API)**:
  - Ketik transaksi dengan bahasa sehari-hari (misal: `beli kopi susu 25rb pakai QRIS` atau `topup QRIS 200rb dari rekening bank biaya admin 1rb`) — dilengkapi pembaca cepat lokal saat offline dan diperkaya otomatis oleh Gemini saat online.
  - **Scan Foto Struk / Bukti Bayar**: Kompresi gambar otomatis ke WebP ringan di browser sebelum diekstrak menjadi draf transaksi.
  - **Ringkasan Insight Bulanan**: Analisis arus kas, perbandingan porsi kategori, dan progres amplop anggaran.
- **Keamanan Brankas Lokal & PIN 4–6 Digit**: Kunci API Gemini dienkripsi di browser menggunakan **Web Crypto API (`AES-GCM` 256-bit)** dengan opsi proteksi **PIN Lokal (`PBKDF2` 210.000 iterasi SHA-256)** dan kunci layar saat aplikasi dibuka.
- **Sinkronisasi Opsional ke Google Sheets & Cadangan 1-Klik**: Hubungkan langsung ke Google Drive pribadi (`spreadsheets.file` scope) tanpa perantara server database, atau ekspor/impor ke **CSV (Excel)** & **JSON** kapan saja.

---

## Tech Stack

| Komponen | Teknologi |
| :--- | :--- |
| **UI & State** | Vite 6 + Preact + `@preact/signals` + TypeScript |
| **PWA & Offline** | `vite-plugin-pwa` (Workbox Service Worker + Web App Manifest) |
| **Penyimpanan & Kripto** | IndexedDB (`idb`) + Web Crypto API (`SubtleCrypto` `AES-GCM` & `PBKDF2`) |
| **Tanggal & Mata Uang** | `Temporal.PlainDate` & `Temporal.PlainYearMonth` (+ conditional `temporal-polyfill`), `Intl.NumberFormat` |
| **Grafik & Ikon** | `roughjs` (Canvas Hachure Charts) + Custom Hand-Drawn SVG Doodles + `lucide-preact` |
| **Testing** | Vitest + `fake-indexeddb` |

---

## Menjalankan di Lokal

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan server pengembangan
npm run dev

# 3. Jalankan pengujian otomatis
npm run test

# 4. Build produksi PWA
npm run build
```

---

## Cara Install PWA di HP

1. Buka **[https://coretuang.vercel.app](https://coretuang.vercel.app)** di browser HP.
2. **Android (Chrome)**: Ketuk ikon menu `⋮` di kanan atas → pilih **Install app / Tambahkan ke layar utama**.
3. **iOS (Safari)**: Ketuk tombol **Share** di bawah → pilih **Add to Home Screen**.
