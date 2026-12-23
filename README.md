# Inventaris Toko — Modul 11: JWT Authentication + Keamanan Dasar

Aplikasi manajemen inventaris toko full-stack yang terdiri dari backend REST API (**NestJS 12 ESM + Prisma 6.19.3 + PostgreSQL**) dan frontend SPA (**React + Vite + TypeScript**), dilengkapi autentikasi **JWT (stateless)**, hashing kata sandi **bcrypt**, **Guard & Middleware**, **Helmet**, **CORS**, **ValidationPipe**, dan **Rate Limiting**.

---

## 1. Deskripsi Project

Project ini mengimplementasikan sistem autentikasi dan keamanan dasar pada aplikasi Inventaris Toko:
- Pengguna wajib melakukan registrasi (`/auth/register`) atau login (`/auth/login`) untuk mendapatkan JWT (`accessToken`).
- Seluruh endpoint resource (`/categories` dan `/products`) dilindungi oleh `JwtAuthGuard` dan `JwtStrategy`.
- Frontend menyimpan sesi JWT di `localStorage` dan mengirimkannya melalui header `Authorization: Bearer <token>`, serta otomatis menghapus sesi dan mengarahkan kembali ke halaman login saat menerima status `401`.

---

## 2. Teknologi yang Digunakan

### Backend (`inventaris-be`)
- **NestJS 12** (ESM — seluruh relative import menggunakan ekstensi `.js`)
- **Node.js LTS v20+**
- **TypeScript** (`module: nodenext`)
- **PostgreSQL**
- **Prisma ORM 6.19.3** (versi dipertahankan pada `6.19.3`)
- **bcrypt** (`SALT_ROUNDS = 10`)
- **@nestjs/jwt**, **@nestjs/passport**, **passport**, **passport-jwt**
- **@nestjs/config** (dengan `validateEnv` fail-fast)
- **class-validator** & **class-transformer**
- **helmet** (security HTTP headers)
- **@nestjs/throttler** (rate limiting global)
- **Vitest** (`vitest`), **@vitest/coverage-v8**, & **Supertest** untuk unit test, coverage, dan E2E testing
- **oxlint** untuk linting

### Frontend (`inventaris-fe`)
- **React 19** + **Vite** + **TypeScript**
- **CSS** (tanpa framework tambahan)
- **Fetch API** untuk komunikasi dengan backend

---

## 3. Struktur Folder

```text
inventaris-toko/
├── inventaris-be/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── auth/
│   │   │   ├── decorators/
│   │   │   │   └── current-user.decorator.ts
│   │   │   ├── dto/
│   │   │   │   ├── login.dto.ts
│   │   │   │   └── register.dto.ts
│   │   │   ├── guards/
│   │   │   │   └── jwt-auth.guard.ts
│   │   │   ├── strategies/
│   │   │   │   └── jwt.strategy.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.service.spec.ts
│   │   │   └── auth.service.ts
│   │   ├── categories/
│   │   │   ├── dto/
│   │   │   │   ├── create-category.dto.ts
│   │   │   │   └── update-category.dto.ts
│   │   │   ├── categories.controller.spec.ts
│   │   │   ├── categories.controller.ts
│   │   │   ├── categories.module.ts
│   │   │   ├── categories.service.spec.ts
│   │   │   └── categories.service.ts
│   │   ├── common/
│   │   │   ├── filters/
│   │   │   │   └── http-exception.filter.ts
│   │   │   └── middleware/
│   │   │       └── logger.middleware.ts
│   │   ├── config/
│   │   │   ├── validate-env.spec.ts
│   │   │   └── validate-env.ts
│   │   ├── prisma/
│   │   │   ├── prisma.module.ts
│   │   │   └── prisma.service.ts
│   │   ├── products/
│   │   │   ├── dto/
│   │   │   │   ├── create-product.dto.ts
│   │   │   │   ├── query-product.dto.ts
│   │   │   │   └── update-product.dto.ts
│   │   │   ├── products.controller.spec.ts
│   │   │   ├── products.controller.ts
│   │   │   ├── products.module.ts
│   │   │   ├── products.service.spec.ts
│   │   │   └── products.service.ts
│   │   ├── app.module.ts
│   │   └── main.ts
│   ├── test/
│   │   ├── app.e2e-spec.ts
│   │   └── inventaris.e2e-spec.ts
│   ├── test.http
│   ├── .env
│   ├── .env.example
│   ├── .gitignore
│   ├── nest-cli.json
│   ├── package.json
│   ├── tsconfig.build.json
│   ├── tsconfig.json
│   ├── vitest.config.e2e.ts
│   └── vitest.config.ts
│
├── inventaris-fe/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── api.ts
│   │   ├── App.css
│   │   ├── App.tsx
│   │   ├── auth.css
│   │   ├── auth.ts
│   │   ├── AuthPage.tsx
│   │   ├── index.css
│   │   ├── main.tsx
│   │   ├── types.ts
│   │   └── vite-env.d.ts
│   ├── .env.example
│   ├── .gitignore
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.app.json
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   └── vite.config.ts
│
├── .gitignore
└── README.md
```

---

## 4. Persyaratan Instalasi

1. **Node.js** versi LTS 20 atau lebih baru (`node -v`).
2. **npm** (`npm -v`).
3. **PostgreSQL** berjalan di `localhost:5432`.
4. (Opsional) Ekstensi **REST Client** di VS Code untuk menjalankan `inventaris-be/test.http`.

Instal dependency masing-masing project di PowerShell:

```powershell
cd inventaris-be
npm install

cd ..\inventaris-fe
npm install
```

---

## 5. Cara Setup PostgreSQL

Pastikan service PostgreSQL aktif, lalu buat database bernama `inventaris_toko`.

Jika menggunakan `psql` (sesuaikan versi PostgreSQL jika berbeda, misalnya `18`):

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE inventaris_toko;"
```

Atau jalankan di pgAdmin / Query Tool:

```sql
CREATE DATABASE inventaris_toko;
```

---

## 6. Cara Konfigurasi Environment

1. Salin `inventaris-be\.env.example` menjadi `inventaris-be\.env` (jika belum ada):

```powershell
cd inventaris-be
Copy-Item .env.example .env
```

2. Buat secret JWT acak menggunakan Node.js:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

3. Isi `inventaris-be\.env` dengan credential PostgreSQL Anda dan secret yang dihasilkan:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/inventaris_toko?schema=public"
JWT_SECRET="tempel-hasil-perintah-di-atas"
JWT_EXPIRES_IN="1d"
AI_PROVIDER="groq"
AI_API_KEY="ISI_DENGAN_API_KEY_GROQ_GEMINI_ATAU_OPENROUTER"
AI_MODEL=""
```

> **Penting:** Aplikasi akan gagal start jika `JWT_SECRET` kosong (`validateEnv`). Jangan pernah menyimpan `.env` ke Git.

4. (Opsional) Untuk frontend, Anda dapat menyalin `inventaris-fe\.env.example` menjadi `inventaris-fe\.env`:

```env
VITE_API_URL="http://localhost:3001"
```

---

## 7. Cara Menjalankan Migration

Setelah database `inventaris_toko` dibuat dan `DATABASE_URL` pada `inventaris-be\.env` valid:

```powershell
cd inventaris-be
npx prisma migrate dev --name init
```

Jika ingin men-generate ulang Prisma Client tanpa migrasi:

```powershell
npx prisma generate
```

---

## 8. Cara Membuka Prisma Studio

Untuk melihat dan mengelola tabel `categories`, `products`, dan `users` secara visual:

```powershell
cd inventaris-be
npx prisma studio
```

---

## 9. Cara Menjalankan Backend

```powershell
cd inventaris-be
npm run start:dev
```

Backend berjalan pada `http://localhost:3001`.

Perintah validasi & pengujian backend (Modul 12):

```powershell
npm run build
npx tsc --noEmit
npm run lint
npm test
npm run test:cov
npm run test:e2e
```

Untuk mencetak SQL query Prisma saat debug:

```powershell
$env:PRISMA_LOG_QUERY = "true"
npm run start:dev
```

---

## 10. Cara Menjalankan Frontend

```powershell
cd inventaris-fe
npm run dev
```

Frontend berjalan pada `http://localhost:5173`.

Perintah build & lint frontend:

```powershell
npm run build
npm run lint
```

---

## 11. Daftar Endpoint API

### Auth (Publik)

| Method | Path | Deskripsi | Status Sukses |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Registrasi user baru (`email`, `password` 8–72 karakter), mengembalikan `{ accessToken, user }` | `201` |
| `POST` | `/auth/login` | Login user (`email`, `password`), mengembalikan `{ accessToken, user }` | `200` |

### Categories (Wajib header `Authorization: Bearer <token>`)

| Method | Path | Deskripsi | Status Sukses |
| --- | --- | --- | --- |
| `GET` | `/categories` | Mengambil semua kategori beserta jumlah produk | `200` |
| `GET` | `/categories/:id` | Mengambil detail kategori berdasarkan UUID | `200` |
| `POST` | `/categories` | Membuat kategori baru (`{ name }`) | `201` |
| `PATCH` | `/categories/:id` | Memperbarui nama kategori berdasarkan UUID | `200` |
| `DELETE` | `/categories/:id` | Menghapus kategori berdasarkan UUID (ditolak `409` jika masih memiliki produk) | `204` |

### Products (Wajib header `Authorization: Bearer <token>`)

| Method | Path | Deskripsi | Status Sukses |
| --- | --- | --- | --- |
| `GET` | `/products` | Mengambil produk; mendukung query `?search=...&categoryId=<uuid>&lowStock=true&skip=0&take=20` (`take` maks `100`) | `200` |
| `GET` | `/products/:id` | Mengambil detail produk berdasarkan UUID | `200` |
| `POST` | `/products` | Menambah produk (`name`, `sku?`, `description?`, `price`, `stock?`, `minStock?`, `categoryId`) | `201` |
| `PATCH` | `/products/:id` | Memperbarui data produk berdasarkan UUID | `200` |
| `DELETE` | `/products/:id` | Menghapus produk berdasarkan UUID | `204` |

### AI Assistant (Wajib header `Authorization: Bearer <token>`)

| Method | Path | Deskripsi | Status Sukses |
| --- | --- | --- | --- |
| `POST` | `/ai/draft-product` | Mengubah teks bebas (`text`, 5–1000 karakter) menjadi draf produk terstruktur via Groq/Gemini/OpenRouter (human-in-the-loop, tidak auto-save ke DB) | `200` |

---

## 12. Cara Melakukan Pengujian JWT

1. **Menggunakan VS Code REST Client (`inventaris-be/test.http`)**:
   - Jalankan request **9 (Registrasi)** dan **10 (Login)** (`# @name login`) terlebih dahulu agar variabel `{{login.response.body.accessToken}}` terisi.
   - Uji request **11–13** (password salah `401`, email duplikat `409`, password pendek `400`).
   - Uji request **14–18** (akses `/products` dan `/categories` tanpa token `401`, dengan token `200`, dan token dimodifikasi `+x` `401`).
   - Uji request **1–8** (CRUD kategori & produk menggunakan token).
   - Uji request **19** (kirim 11 kali dalam 1 menit -> request ke-11 menghasilkan `429`).

2. **Menguji Rate Limiting lewat PowerShell** (pastikan backend sedang berjalan):

```powershell
1..12 | ForEach-Object {
  $i = $_
  try {
    $r = Invoke-WebRequest -Uri "http://localhost:3001/auth/login" -Method POST -ContentType "application/json" -Body '{"email":"budi@example.com","password":"salah-total"}' -UseBasicParsing
    "$i -> $($r.StatusCode)"
  } catch {
    "$i -> $([int]$_.Exception.Response.StatusCode)"
  }
}
```

Hasil yang diharapkan: baris 1–10 bernilai `401`, baris 11–12 bernilai `429`.

---

## 13. Penjelasan Keamanan Dasar

- **Password Hashing (`bcrypt`, `SALT_ROUNDS = 10`)**: Kata sandi tidak pernah disimpan dalam bentuk plaintext ataupun dikembalikan dalam response API. Salt acak dan cost factor memperlambat serangan brute-force.
- **JWT Stateless Authentication**: Token ditandatangani dengan `HMAC-SHA256` menggunakan `JWT_SECRET` dari environment variable (`JWT_EXPIRES_IN` default `1d`). `JwtStrategy` juga memeriksa keberadaan user di database setiap kali token terverifikasi.
- **Fail-fast Config (`validateEnv`)**: Aplikasi menolak start jika `JWT_SECRET` kosong, mencegah penggunaan secret bawaan yang tidak aman.
- **Proteksi Endpoint (`JwtAuthGuard`)**: Dipasang pada `CategoriesController` dan `ProductsController` sehingga hanya permintaan dengan token valid yang dilayani.
- **Middleware (`LoggerMiddleware`)**: Mencatat `method` dan `originalUrl` tanpa pernah mencatat body, password, maupun header `Authorization`.
- **Validasi Input (`ValidationPipe`)**: `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true` menolak properti asing dengan status `400`.
- **SQL Injection, XSS, CSRF**:
  - Prisma Client menggunakan *parameterized query* sehingga aman dari SQL injection.
  - React melakukan auto-escaping pada JSX dan `helmet()` menambahkan security HTTP headers (`X-Content-Type-Options: nosniff`, `Content-Security-Policy`, menghapus `X-Powered-By`).
  - CORS dibatasi hanya untuk `http://localhost:5173`, dan token dikirim melalui header `Authorization: Bearer` (bukan cookie otomatis) sehingga tidak rentan CSRF klasik.
- **Rate Limiting (`ThrottlerModule` + `ThrottlerGuard`)**: Mengikuti konfigurasi praktikum (`ttl: 60_000` ms, `limit: 10` request per IP per endpoint). *Catatan:* Karena bersifat global, pencarian produk yang terlalu cepat (>10 request/menit) juga dapat memicu `429`, yang ditangani oleh frontend dengan pesan *"Terlalu banyak permintaan, coba lagi sebentar lagi"*.

---

## 14. Deployment Production

Backend dan frontend sudah disiapkan untuk deployment production tanpa nilai hard-coded:

- **Health Check**: `GET /health` (publik, `@SkipThrottle()`, memeriksa koneksi PostgreSQL via `SELECT 1`).
- **CORS Dinamis**: Diatur lewat `CORS_ORIGIN` (mendukung multi-origin dipisah koma, menolak wildcard `*`) di `inventaris-be/src/config/cors.config.ts`.
- **Variabel Environment Backend Baru**:
  - `NODE_ENV` (`development` / `production`)
  - `PORT` (default `3001`, divalidasi `1–65535`)
  - `HOST` (default `0.0.0.0`)
  - `CORS_ORIGIN` (wajib diisi saat `NODE_ENV=production`)
  - `TRUST_PROXY` (`true` di belakang reverse proxy agar `ThrottlerGuard` membaca IP client asli; otomatis aktif saat `NODE_ENV=production`)
- **Skrip Production Backend (`inventaris-be/package.json`)**:
  - `npm run build:prod` (`prisma generate && nest build`)
  - `npm run prisma:migrate:deploy` (`prisma migrate deploy` — aman & non-interaktif untuk production)
  - `npm run start:migrate:prod` (`prisma migrate deploy && node dist/main.js`)
- **Blueprint & Konfigurasi Hosting**:
  - `render.yaml` — Render Blueprint untuk PostgreSQL + `inventaris-be` (`healthCheckPath: /health`)
  - `inventaris-be/Dockerfile` & `inventaris-be/.dockerignore` — container multi-stage Node 22-slim + OpenSSL
  - `inventaris-fe/vercel.json` & `inventaris-fe/public/_redirects` — SPA fallback rewrite untuk Vercel/Netlify
