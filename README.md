# Geekz License System

Sistem manajemen license key untuk produk **Digiflazz Extension**, **WhatsApp Bot**, dan **Telegram Bot**. Terdiri dari halaman publik untuk pengecekan license, panel owner untuk mengelola license, dan REST API serverless (Vercel) dengan database Firebase Firestore.

> Versi ini hanya mengubah tampilan (monochrome hitam-putih, modern & elegant) dan merapikan kode frontend. **Endpoint, payload, dan perilaku API tidak diubah**, sehingga integrasi pengguna yang sudah berjalan tetap aman.

---

## Fitur

- Cek status license key beserta status tiap produk (Digiflazz, WhatsApp, Telegram).
- Aktivasi license per produk dengan pengikatan ke satu device.
- Pelepasan device per produk agar license bisa dipakai di perangkat lain.
- Panel owner: login, daftar license, tambah/update, hapus, dan statistik ringkas.
- Dukungan format license lama (single device) yang otomatis dimigrasi ke format multi-produk.
- Proteksi panel owner memakai JWT (masa berlaku 24 jam) dan rate limit login.

---

## Struktur Project

```
SCLK/
├── index.html              Halaman publik: cek status license & lepas device
├── dashboard.js            Logika halaman publik (fetch info & release)
├── admin.html              Halaman owner panel: login + kelola license
├── admin.js                Logika owner panel (login, list, save, delete)
├── styles.css              Stylesheet bersama (tema monochrome hitam-putih)
├── package.json            Dependensi & script
├── vercel.json             Konfigurasi CORS & rewrite untuk Vercel
├── README.md               Dokumentasi ini
├── lib/
│   └── firebaseAdmin.js    Inisialisasi Firebase Admin SDK + Firestore
└── api/
    ├── options.js          Handler preflight OPTIONS (CORS)
    ├── admin/
    │   ├── _checkAdmin.js  Validasi password owner
    │   ├── _rateLimit.js   Rate limit percobaan login
    │   ├── _verifyToken.js Verifikasi JWT pada request admin
    │   ├── login.js        POST login owner -> token JWT
    │   ├── license-save.js POST simpan / update license
    │   ├── license-delete.js POST hapus license
    │   └── licenses-list.js GET daftar seluruh license
    └── license/
        ├── activate.js     POST aktivasi license ke device
        ├── info.js         GET info license
        └── release.js      POST lepas device dari license
```

---

## Alur Kerja

1. **Pengguna** membuka `index.html`, memasukkan license key, lalu menekan **Cek License**.
2. `dashboard.js` memanggil `GET /api/license/info?licenseKey=...`.
3. API mengembalikan status license dan status tiap produk (`digiflazz`, `whatsapp`, `telegram`).
4. Jika device aktif, pengguna bisa melepas device lewat tombol **Lepaskan** -> `POST /api/license/release`.
5. **Owner** membuka `admin.html`, login dengan password owner -> `POST /api/admin/login` (mengembalikan token JWT).
6. Token disimpan di `localStorage` (`geekz_admin_token`) dan dikirim via header `X-Admin-Token` untuk operasi admin.

---

## API

Base URL yang dipakai frontend saat ini: `https://license.amgeekz.my.id/` (hardcoded di `dashboard.js` dan `admin.js`). Ganti nilai `API_BASE` jika deploy di domain lain.

### Publik (tanpa token)

| Method | Endpoint | Query / Body | Keterangan |
|--------|----------|--------------|------------|
| `GET`  | `/api/license/info` | `?licenseKey=KEY` | Ambil detail license + status produk |
| `POST` | `/api/license/activate` | `{ licenseKey, deviceId, deviceName, product }` | Aktivasi license ke device (`product`: `digiflazz` \| `whatsapp` \| `telegram`) |
| `POST` | `/api/license/release` | `{ licenseKey, product }` | Lepas device dari license |
| `OPTIONS` | `/api/options` | - | Preflight CORS |

### Admin (butuh token JWT)

| Method | Endpoint | Header / Body | Keterangan |
|--------|----------|---------------|------------|
| `POST` | `/api/admin/login` | Header `X-Admin-Key: <password>` | Login, mengembalikan `{ token }` |
| `GET`  | `/api/admin/licenses-list` | Header `X-Admin-Token` | Daftar seluruh license |
| `POST` | `/api/admin/license-save` | Header `X-Admin-Token`, body `{ licenseKey, ownerEmail, status }` | Simpan / update license |
| `POST` | `/api/admin/license-delete` | Header `X-Admin-Token`, body `{ licenseKey }` | Hapus license |

Contoh respons `info`:

```json
{
  "ok": true,
  "license": {
    "licenseKey": "GEEKZ-XXXX-XXXX",
    "ownerEmail": "nama@email.com",
    "status": "active",
    "products": {
      "digiflazz": { "status": "active", "deviceId": "abc", "deviceName": "PC-1" },
      "whatsapp": { "status": "unused" },
      "telegram": { "status": "unused" }
    },
    "firstActivated": "2025-01-01T00:00:00.000Z",
    "lastCheckin": "2025-01-02T00:00:00.000Z"
  }
}
```

---

## Model Data (Firestore)

Koleksi: `licenses`, dengan ID dokumen = `licenseKey`.

| Field | Tipe | Keterangan |
|-------|------|------------|
| `licenseKey` | string | Kunci license |
| `ownerEmail` | string | Email pemilik (opsional) |
| `status` | string | `unused` \| `active` \| `disabled` |
| `products` | map | Data per produk (lihat di bawah) |
| `firstActivated` | timestamp | Aktivasi pertama |
| `lastCheckin` | timestamp | Check-in terakhir |
| `deviceId`, `deviceName` | string | Field legacy (format lama) |

Struktur `products.<produk>`:

```json
{
  "status": "active",
  "deviceId": "device-123",
  "deviceName": "Nama Device",
  "firstActivated": "<timestamp>",
  "lastCheckin": "<timestamp>"
}
```

---

## Environment Variables

Set di dashboard Vercel (Project Settings -> Environment Variables):

| Variable | Wajib | Keterangan |
|----------|-------|------------|
| `FIREBASE_SERVICE_ACCOUNT` | Ya | JSON service account Firebase (satu baris) |
| `OWNER_PASSWORD` | Ya | Password login owner panel |
| `JWT_SECRET` | Ya | Secret untuk menandatangani token admin |

---

## Menjalankan / Deploy

```bash
npm install
npm run dev      # menjalankan Vercel dev server
```

Deploy:

```bash
vercel --prod
```

Pastikan `styles.css`, `index.html`, dan `admin.html` berada di root project agar dapat diakses langsung.

---

## Perubahan pada Versi Ini

- **Tema monochrome** hitam-putih yang elegant & modern untuk `index.html` dan `admin.html`.
- **Stylesheet bersama** `styles.css` untuk menghilangkan duplikasi CSS inline.
- **Perbaikan bug** di `dashboard.js`: elemen `btn-release` yang tidak ada tidak lagi menyebabkan error sehingga handler Enter dan auto-check `?license=` kembali berjalan normal.
- **Pembersihan kode**: menghapus `console.log` debug, emoji pada label/status, dan event listener logout ganda di `admin.js`.
- **Perbaikan kecil UI**: label form, atribut aksesibilitas, status dengan indikator titik monokrom, dan tampilan responsif.
- **ID elemen, endpoint, payload, dan alur license tidak berubah** agar kompatibel dengan pengguna lama.

---

## Saran Penambahan (Belum Diimplementasikan)

Ide pengembangan lanjutan agar sistem tetap aman dan mudah dikelola:

1. **Keamanan**
   - Simpan hash password owner (bcrypt/argon2) alih-alih plaintext di env.
   - Rotasi `JWT_SECRET` berkala dan dukung revoke token.
   - Batasi `Access-Control-Allow-Origin` ke domain sendiri (saat ini `*`).
   - Rate limit juga untuk endpoint `info`, `activate`, dan `release`.
   - Tambahkan audit log aktivitas admin (siapa, kapan, aksi apa).
2. **Manajemen License**
   - Masa berlaku / expiry date dan perpanjangan otomatis.
   - Paket/plan (trial, basic, pro) dengan batas jumlah produk/device.
   - Generate license massal (bulk) dan format prefix kustom.
   - Pencarian, filter status, dan pagination pada daftar license.
   - Tombol salin license key dan export daftar ke CSV/JSON.
3. **UX & Operasional**
   - Konfirmasi modal kustom sebagai pengganti `confirm()` bawaan browser.
   - Indikator loading / disabled pada tombol saat request berjalan.
   - Halaman 404 dan health-check endpoint (`/api/health`).
   - Notifikasi email/webhook saat license diaktivasi atau dilepas.
   - Dukungan multi-bahasa (ID/EN) dan aksesibilitas (ARIA, fokus keyboard).
4. **Kualitas Kode**
   - Pindahkan `API_BASE` ke konfigurasi (mis. `config.js`) agar tidak hardcoded.
   - Tambahkan unit/integration test untuk handler API.
   - Validasi input yang lebih ketat (format license key, email).
   - Migrasi bertahap ke TypeScript untuk keamanan tipe.

---

## Kontribusi

Terbuka untuk kontribusi. Silakan buat pull request untuk penambahan fitur, perbaikan bug, atau dokumentasi.

## Lisensi

Lisensi belum ditentukan. Silakan hubungi [amgeekz](https://github.com/amgeekz) untuk pertanyaan lebih lanjut.
