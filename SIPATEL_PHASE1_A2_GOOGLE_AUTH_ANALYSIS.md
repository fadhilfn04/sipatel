# FASE 1 — Analisis A2: Risiko Google Auto-Signup & Registrasi Mandiri

> **Status: ANALISIS SAJA — konfigurasi authentication TIDAK diubah** (sesuai instruksi).
> Bukti: `app/api/auth/[...nextauth]/auth-options.ts`, `app/api/auth/signup/route.ts`,
> `prisma/schema.prisma` (default `User.status = INACTIVE`), dan query read-only
> terhadap produksi (`scripts/verify-phase1-a2-default-role.ts`).

---

## 1. Mekanisme Saat Ini (terbukti dari kode + data)

### 1.1 Jalur registrasi (DUA jalur terbuka)

| Jalur | Proteksi | Hasil |
|---|---|---|
| **Credentials** `POST /api/auth/signup` | reCAPTCHA + schema (email/nama/password/NIK/nama_cabang) + cek NIK unik | User `ACTIVE` + role default + **anggota record dibuat** |
| **Google OAuth** (GoogleProvider) | Tidak ada (hanya perlu akun Google apa pun) | User `ACTIVE` + role default (`password=''`) |

### 1.2 Default role (query produksi, 2026-02-12)

| Field | Nilai |
|---|---|
| Role default (`isDefault=true`) | **`user` ("User Data")** — satu-satunya |
| Permission role default | **`access_keanggotaan`, `view_keanggotaan`, `manage_keangg​otaan`** |
| User OAuth existing | **0 dari 38** (fitur Google belum pernah dipakai) |
| User `password=''` | 0 |

### 1.3 Perilaku kunci yang terbukti

1. **`status: 'ACTIVE'` langsung** pada kedua jalur (Google: eksplisit; signup: `UserStatus.ACTIVE` — padahal default schema Prisma adalah `INACTIVE`, artinya verifikasi email sengaja dinonaktifkan di kode, komentar: *"email verification disabled"*).
2. **`allowDangerousEmailAccountLinking: true`** — akun Google dengan email yang sama dengan user credentials akan LANGSUNG ter-link tanpa verifikasi kepemilikan akun credentials.
3. **`emailVerifiedAt: now()`** diisi otomatis (email Google memang terverifikasi oleh Google — wajar untuk provider Google, tetapi flag ini juga yang membuat flag berbahaya jika provider lain ditambahkan nanti).
4. Login (`authorize`) hanya mengecek `status === 'ACTIVE'` — tidak ada blokir domain/undangan.
5. Tidak ada pembatasan domain email apa pun.

## 2. Penilaian Risiko

| # | Risiko | Tingkat | Penjelasan |
|---|---|---|---|
| R-A2-1 | **Registrasi mandiri → akses data 34.076 anggota.** Role default punya `view_keanggotaan` → `GET /api/anggota` mengembalikan seluruh data anggota (NIK, alamat, no HP, `norek_bank`). `manage_keanggotaan` → dapat mengajukan create/edit/hapus (non-admin → lewat approval, tetap bisa mengirim usulan & melihat semua data). | 🔴 **P0** (dampak: kebocoran PII massal; exploitability: tinggi — cukup daftar via Google/reCAPTCHA) |
| R-A2-2 | `allowDangerousEmailAccountLinking: true` | 🟡 P2 saat ini (Google memverifikasi email; risiko nyata muncul jika ditambah provider OAuth lain dengan email tak terverifikasi) |
| R-A2-3 | Tanpa pembatasan domain / allowlist email | 🟡 P1 bila registrasi memang ditujukan internal (domain korporat) |
| R-A2-4 | `password: ''` untuk user OAuth | 🟢 P3 (bcrypt.compare gagal aman — tidak bisa login via credentials) |
| R-A2-5 | Tidak ada audit khusus pendaftaran mandiri (login/logout tercatat via events; signup tidak menulis `audit_log` khusus) | 🟢 P3 |

**Konteks operasional:** 0 user OAuth saat ini → celah ini **belum terekspos**, tetapi aktif sejak kode dideploy — cukup satu pihak mengetahui tombol "Sign in with Google" (halaman signin) untuk mulai menguras data.

## 3. Opsi Mitigasi (MENUNGGU PERSETUJUAN — tidak ada yang dieksekusi)

| Opsi | Tindakan | Dampak operasional |
|---|---|---|
| **A (paling kuat)** | Matikan auto-create user di callback `profile()` Google — sign-in Google hanya untuk user yang sudah ada (dibuat admin). | Registrasi mandiri Google tertutup; admin mengelola onboarding. Tanpa efek pada 38 user existing. |
| B | Ubah auto-signup → `status: INACTIVE` + notifikasi admin untuk aktivasi manual (selaras default schema Prisma). | User baru tidak bisa login sampai diaktifkan admin. Mengubah alur aktivasi — **perlu persetujuan**. |
| C | Pembatasan domain email (allowlist, mis. domain korporat P2TEL) pada kedua jalur signup. | Registrasi eksternal tertutup; perlu daftar domain resmi dari bisnis. |
| D | Kurangi permission role default (mis. hapus `view_keanggotaan`/`manage_keanggotaan` → tanpa akses modul sampai dinaikkan peran). | **Mengubah mapping permission role** — eksplisit di luar mandat tanpa persetujuan; dicatat sebagai opsi. |
| E | Status quo + monitoring | R-A2-1 tetap terbuka. |

**Rekomendasi teknis (tanpa mengubah auth sekarang):** Opsi **A** untuk Google + evaluasi **D** sebagai keputusan bisnis role-default. Kombinasi A+D menutup P0 dengan perubahan paling kecil. Sisa opsi menyesuaikan kebijakan onboarding yang diinginkan bisnis.

## 4. Batasan Analisis
- Tidak menjalankan sign-up percobaan (menulis data produksi).
- Data 38 user & role diperoleh read-only; permission slug role default dikutip apa adanya.
- Keycloak/layanan eksternal tidak tersentuh.
