# Geekz License System

Sistem manajemen license key untuk produk **Digiflazz Extension**, **WhatsApp Bot**, dan **Telegram Bot**. Terdiri dari halaman publik untuk pengecekan license, panel owner untuk mengelola license, dan REST API serverless (Vercel) dengan database Firebase Firestore.

> **Kompatibilitas:** endpoint, format request, dan field respons lama tetap dipertahankan. Fitur baru (plan, expiry, bulk generate, keamanan) bersifat **aditif**. License lama tanpa `plan`/`expiresAt` tetap berjalan seperti biasa, sehingga program yang sudah terintegrasi tidak perlu diubah.

---

## Fitur

- Cek status license key beserta status tiap produk (Digiflazz, WhatsApp, Telegram), plan, dan masa berlaku.
- Aktivasi license per produk dengan pengikatan ke satu device.
- Pelepasan device per produk agar license bisa dipakai di perangkat lain.
- Panel owner: login, daftar license, tambah/update, hapus, statistik ringkas.
- **Tema terang/gelap** (monochrome) dengan pilihan tersimpan di browser.
- **Plan** opsional dengan batas jumlah produk yang bisa diaktifkan.
- **Expiry** opsional per license, ditegakkan saat aktivasi.
- **Bulk generate** license sekaligus dari panel owner.
- Dukungan format license lama (single device) yang otomatis dimigrasi ke format multi-produk.
- Proteksi panel owner memakai JWT (24 jam), rate limit login, dan dukungan password hash.

---

## Struktur Project

```
SCLK/
├── index.html                  Halaman publik: cek status license & lepas device
├── dashboard.js                Logika halaman publik (fetch info & release)
├── admin.html                  Halaman owner panel: login, kelola & bulk license
├── admin.js                    Logika owner panel
├── styles.css                  Stylesheet bersama (tema gelap & terang)
├── theme.js                    Pengatur tema (localStorage + prefers-color-scheme)
├── package.json                Dependensi & script
├── vercel.json                 Header keamanan & rewrite untuk Vercel
├── README.md                   Dokumentasi ini
├── scripts/
│   └── hash-password.js        Generator hash password owner (scrypt)
├── lib/
│   ├── firebaseAdmin.js        Inisialisasi Firebase Admin SDK + Firestore
│   ├── plans.js                Definisi plan & helper expiry
│   └── security.js             CORS, header keamanan, validasi, timing-safe compare
└── api/
    ├── options.js              Handler preflight OPTIONS (CORS)
    ├── admin/
    │   ├── _checkAdmin.js      Validasi password owner (hash / plaintext)
    │   ├── _rateLimit.js       Rate limit percobaan login
    │   ├── _verifyToken.js     Verifikasi JWT pada request admin
    │   ├── login.js            POST login owner -> token JWT
    │   ├── license-save.js     POST simpan / update license (plan & expiry)
    │   ├── license-delete.js   POST hapus license
    │   ├── license-bulk-generate.js  POST generate license massal
    │   └── licenses-list.js    GET daftar seluruh license
    └── license/
        ├── activate.js         POST aktivasi license ke device
        ├── info.js             GET info license
        └── release.js          POST lepas device dari license
```

---

## Alur Kerja

1. **Pengguna** membuka `index.html`, memasukkan license key, lalu menekan **Cek License**.
2. `dashboard.js` memanggil `GET /api/license/info?licenseKey=...`.
3. API mengembalikan status license, status tiap produk, plan, dan info expiry.
4. Jika device aktif, pengguna bisa melepas device lewat tombol **Lepaskan** -> `POST /api/license/release`.
5. **Owner** membuka `admin.html`, login dengan password owner -> `POST /api/admin/login` (mengembalikan token JWT).
6. Token disimpan di `localStorage` (`geekz_admin_token`) dan dikirim via header `X-Admin-Token` untuk operasi admin.
7. Owner dapat membuat license massal melalui kartu **Bulk Generate License**.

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
| `POST` | `/api/admin/license-save` | Header `X-Admin-Token`, body `{ licenseKey, ownerEmail, status, plan, expiresAt }` | Simpan / update license |
| `POST` | `/api/admin/license-delete` | Header `X-Admin-Token`, body `{ licenseKey }` | Hapus license |
| `POST` | `/api/admin/license-bulk-generate` | Header `X-Admin-Token`, body `{ count, prefix, ownerEmail, plan, durationDays, status }` | Generate license massal (maks 500) |

Contoh respons `info` (field lama tetap ada, field baru ditambahkan):

```json
{
  "ok": true,
  "license": {
    "licenseKey": "GEEKZ-XXXX-XXXX",
    "ownerEmail": "nama@email.com",
    "status": "active",
    "plan": "pro",
    "expiresAt": "2026-12-31T00:00:00.000Z",
    "expired": false,
    "daysRemaining": 26,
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

### Perilaku Expiry & Plan

- License **tanpa** `expiresAt` dianggap berlaku selamanya (kompatibel dengan license lama).
- Jika `expiresAt` sudah lewat, `POST /api/license/activate` mengembalikan `403` dengan `{ ok: false, expired: true }`. Endpoint `info` tetap mengembalikan `ok: true` disertai `expired: true` dan `daysRemaining`.
- License **tanpa** `plan` tidak dibatasi jumlah produk (kompatibel dengan license lama).
- Jika `plan` diisi, aktivasi produk baru dibatasi `maxProducts`:

| Plan | Maks. produk | Rekomendasi durasi |
|------|--------------|--------------------|
| `trial` | 1 | 7 hari |
| `basic` | 1 | 30 hari |
| `pro` | 3 | 30 hari |
| `enterprise` | 3 | 365 hari |

> `durationDays` hanya dipakai saat **bulk generate**. Jika `durationDays` dihilangkan dan `plan` diisi, dipakai durasi default plan; jika `durationDays` bernilai `0`, license dibuat tanpa expiry. Untuk single license, expiry diatur manual lewat field `expiresAt`.

---

## Model Data (Firestore)

Koleksi: `licenses`, dengan ID dokumen = `licenseKey`.

| Field | Tipe | Keterangan |
|-------|------|------------|
| `licenseKey` | string | Kunci license |
| `ownerEmail` | string | Email pemilik (opsional) |
| `status` | string | `unused` \| `active` \| `disabled` |
| `plan` | string \| null | `trial` \| `basic` \| `pro` \| `enterprise` (opsional) |
| `expiresAt` | timestamp \| null | Batas berlaku (opsional) |
| `products` | map | Data per produk (lihat di bawah) |
| `firstActivated` | timestamp | Aktivasi pertama |
| `lastCheckin` | timestamp | Check-in terakhir |
| `createdAt` | timestamp | Dibuat (bulk generate) |
| `updatedAt` | timestamp | Diperbarui |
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
| `OWNER_PASSWORD` | Ya* | Password login owner (plaintext) |
| `OWNER_PASSWORD_HASH` | Ya* | Hash password owner (scrypt). Jika diisi, menggantikan `OWNER_PASSWORD` |
| `JWT_SECRET` | Ya | Secret untuk menandatangani token admin |
| `ALLOWED_ORIGIN` | Tidak | Origin yang diizinkan, pisahkan koma. Default `*` (kompatibel) |

\* Gunakan salah satu. Disarankan `OWNER_PASSWORD_HASH`.

Membuat hash password:

```bash
node scripts/hash-password.js "passwordRahasia"
# atau
npm run hash-password -- "passwordRahasia"
```

Salin output `scrypt$...$...` ke `OWNER_PASSWORD_HASH`.

### Catatan Keamanan

- Perbandingan password memakai `crypto.timingSafeEqual` (anti timing attack).
- Login dibatasi 10 percobaan per 15 menit per IP (in-memory, per instance).
- CORS diatur per-endpoint melalui `ALLOWED_ORIGIN`; header keamanan (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) dipasang lewat `vercel.json`.
- Respons API memakai `Cache-Control: no-store`.
- Validasi input: format license key, status, plan, product, dan tanggal expiry.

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

Pastikan `styles.css`, `theme.js`, `index.html`, dan `admin.html` berada di root project agar dapat diakses langsung.

---

## Perubahan pada Versi Ini

- **Tema terang & gelap**: `styles.css` memakai CSS variables; `theme.js` menyimpan pilihan dan mengikuti `prefers-color-scheme`.
- **Plan & expiry**: field `plan` dan `expiresAt` pada license, penegakan saat aktivasi, serta info expiry di API.
- **Bulk generate**: endpoint `/api/admin/license-bulk-generate` + kartu UI di owner panel.
- **Keamanan**: dukungan `OWNER_PASSWORD_HASH` (scrypt), timing-safe compare, rate limit login yang benar-benar menghentikan request, CORS via `ALLOWED_ORIGIN`, header keamanan, dan validasi input.
- **Perbaikan bug** di `dashboard.js`: elemen `btn-release` yang tidak ada tidak lagi menyebabkan error, sehingga handler Enter dan auto-check `?license=` berjalan normal.
- **Pembersihan kode**: menghapus `console.log` debug, emoji pada label/status, dan event listener logout ganda di `admin.js`.
- **ID elemen, endpoint, payload lama, dan alur license tidak berubah** agar kompatibel dengan pengguna lama.

---

## Saran Penambahan (Belum Diimplementasikan)

1. **Keamanan lanjutan**
   - Rotasi `JWT_SECRET` berkala dan dukung revoke token (mis. daftar `jti`).
   - Rate limit terdistribusi (Redis/Upstash) agar konsisten lintas instance serverless.
   - Rate limit untuk endpoint publik (`info`, `activate`, `release`).
   - Audit log aktivitas admin (siapa, kapan, aksi apa).
   - 2FA untuk owner panel.
2. **Manajemen License**
   - Perpanjangan otomatis / perpanjang massal berdasarkan plan.
   - Batas device per produk (saat ini satu device per produk).
   - Pencarian, filter status/plan, dan pagination pada daftar license.
   - Export daftar ke CSV/JSON dan impor license.
   - Prefix & format key kustom yang lebih fleksibel.
3. **UX & Operasional**
   - Modal konfirmasi kustom sebagai pengganti `confirm()` bawaan browser.
   - Indikator loading/disabled pada tombol saat request berjalan.
   - Halaman 404 dan health-check endpoint (`/api/health`).
   - Notifikasi email/webhook saat license diaktivasi, dilepas, atau hampir expired.
   - Dukungan multi-bahasa (ID/EN) dan peningkatan aksesibilitas (ARIA, fokus keyboard).
4. **Kualitas Kode**
   - Pindahkan `API_BASE` ke konfigurasi (mis. `config.js`) agar tidak hardcoded.
   - Tambahkan unit/integration test untuk handler API.
   - Migrasi bertahap ke TypeScript untuk keamanan tipe.

---

## Kontribusi

Terbuka untuk kontribusi. Silakan buat pull request untuk penambahan fitur, perbaikan bug, atau dokumentasi.

## Lisensi

Lisensi belum ditentukan. Silakan hubungi [amgeekz](https://github.com/amgeekz) untuk pertanyaan lebih lanjut.
