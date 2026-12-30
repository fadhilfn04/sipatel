# Buku Panduan Pengguna (Manual Book) SIPATEL

**Sistem Informasi Persatuan Pensiunan Telkom (P2TEL)**

| Informasi | Detail |
| --- | --- |
| **Nama Aplikasi** | SIPATEL (Sistem Informasi Persatuan Pensiunan Telkom) |
| **Alamat Aplikasi** | https://sipatel.vercel.app |
| **Versi Dokumen** | 1.0 |
| **Tanggal Pembaruan** | 30 Desember 2026 |
| **Sasaran Pengguna** | Pensiunan, Pengurus Cabang (PC), Pengurus Pusat (PP), Keuangan, dan Administrator |

---

## Kata Pengantar

Assalamu'alaikum Warahmatullahi Wabarakatuh / Salam sejahtera bagi Bapak/Ibu Pensiunan Telkom.

Buku panduan ini disusun untuk memudahkan Bapak/Ibu dalam menggunakan aplikasi **SIPATEL (Sistem Informasi P2TEL)**. Bahasa dan langkah-langkah di dalam panduan ini dibuat singkat, jelas, dan berurutan agar mudah diikuti oleh seluruh pengguna — baik untuk melihat ringkasan data, memperbarui data anggota, mengunggah dokumen iuran, hingga mengajukan dan memantau Dana Kematian.

---

## Daftar Isi

1. [Pengenalan Aplikasi & Peran Pengguna](#1-pengenalan-aplikasi--peran-pengguna)
2. [Masuk Aplikasi, Dasbor & Navigasi Dasar](#2-masuk-aplikasi-dasbor--navigasi-dasar)
3. [Pengelolaan Akun Pribadi](#3-pengelolaan-akun-pribadi)
4. [Modul Keanggotaan](#4-modul-keanggotaan)
   - [4.1 Pendaftaran Anggota Baru](#41-pendaftaran-anggota-baru)
   - [4.2 Pengelolaan Data](#42-pengelolaan-data)
   - [4.3 Perubahan Data Pribadi](#43-perubahan-data-pribadi)
   - [4.4 Penggantian Rekening](#44-penggantian-rekening)
   - [4.5 Perubahan Kepengurusan](#45-perubahan-kepengurusan)
   - [4.6 Pemberhentian Pengurus](#46-pemberhentian-pengurus)
   - [4.7 Mutasi Cabang](#47-mutasi-cabang)
   - [4.8 Ketersediaan Iuran](#48-ketersediaan-iuran)
   - [4.9 Data Meninggal Dunia](#49-data-meninggal-dunia)
   - [4.10 Pewarisan NIK](#410-pewarisan-nik)
   - [4.11 Pengakhiran Keanggotaan](#411-pengakhiran-keanggotaan)
5. [Modul Pelayanan — Dana Kematian](#5-modul-pelayanan--dana-kematian)
6. [Manajemen Pengguna & Riwayat Aktivitas](#6-manajemen-pengguna--riwayat-aktivitas)
7. [Ketentuan Unggah Dokumen & Keamanan](#7-ketentuan-unggah-dokumen--keamanan)
8. [Pemecahan Masalah Umum (Troubleshooting)](#8-pemecahan-masalah-umum-troubleshooting)
9. [Lampiran Ringkas](#9-lampiran-ringkas)

---

## 1. Pengenalan Aplikasi & Peran Pengguna

**SIPATEL** adalah sistem terpusat untuk mengelola administrasi keanggotaan dan pelayanan P2TEL secara tertib, cepat, dan aman.

### Peran Pengguna & Hak Akses
Menu yang tampil di bilah samping (sidebar) menyesuaikan peran akun Bapak/Ibu:

- **Pengurus Cabang (PC):** Mengelola data anggota, mutasi, ketersediaan iuran, pencatatan kematian, dan pengajuan Dana Kematian **khusus untuk cabangnya sendiri**.
- **Pengurus Pusat (PP) & Pimpinan Pusat (Ketua Umum, Ketua I/II, Kabid Pusat, Badan Pengawas Pusat):** Memantau data lintas cabang, memverifikasi berkas, serta memberikan persetujuan akhir.
- **Keuangan:** Memantau pembayaran sumbangan dan laporan keuangan terkait.
- **Administrator:** Mengelola seluruh modul, pengguna, role, hak akses, konfigurasi, dan riwayat aktivitas.

---

## 2. Masuk Aplikasi, Dasbor & Navigasi Dasar

### 2.1 Cara Masuk (Login)
1. Buka alamat **https://sipatel.vercel.app** melalui browser (Chrome, Edge, atau Safari).
2. Masukkan **Email** dan **Kata Sandi** yang terdaftar.
3. Klik tombol **Masuk**.

> **Catatan:** Pendaftaran akun baru dilakukan oleh Administrator SIPATEL. Pendaftaran mandiri melalui Google tidak diaktifkan demi keamanan data anggota.

### 2.2 Menggunakan Halaman Dasbor (`/`)
Halaman Dasbor menyajikan ringkasan operasional SIPATEL:
- **Pilihan Periode:** `7 Hari`, `30 Hari`, `3 Bulan`, `6 Bulan`, dan `1 Tahun`.
- **Tombol Perbarui Data:** Untuk memuat angka dan grafik terbaru.
- **Kartu Ringkasan (KPI):** Total Anggota, Anggota Aktif, Nonaktif/Berhenti, Meninggal Dunia, Pengurus Aktif, Kepatuhan Iuran, Pendaftaran Baru, Mutasi Menunggu, Dana Kematian Diproses, dan Sumbangan Terkumpul. *(Sebagian kartu dapat diklik untuk langsung membuka modul terkait.)*
- **Grafik & Monitoring:** Pertumbuhan anggota, status keanggotaan, distribusi usia, anggota per cabang/regional, pengurus per jabatan, sumbangan per bulan, serta monitoring pengajuan yang menunggu proses.

### 2.3 Mode Gelap (Dark Mode) & Pusat Bantuan (FAQ)
- **Dark Mode:** Klik foto profil di pojok kanan atas → geser tombol **Dark Mode** sesuai kenyamanan mata.
- **FAQ (`/faq`):** Klik menu **FAQ** di bagian bawah sidebar kapan saja untuk mencari panduan cepat.

---

## 3. Pengelolaan Akun Pribadi

### 3.1 Mengganti Nama & Foto Profil (`/user-management/account`)
1. Klik foto profil di pojok kanan atas → pilih **Akun Saya**.
2. Klik **Lampirkan Gambar** untuk memilih foto baru *(format PNG, JPEG, atau GIF, ukuran **di bawah 1 MB**)*.
3. Ubah kolom **Nama** bila diperlukan.
4. Klik **Simpan Profil**. Foto baru akan langsung tampil di header dan menu akun tanpa menghilangkan menu sidebar.

### 3.2 Mengganti Alamat Email (`/user-management/account/security`)
1. Buka **Akun Saya** → pindah ke tab **Security** (atau klik **Ubah Password** dari menu profil).
2. Pada bagian **Email**, klik tombol **Ubah Email**.
3. Masukkan alamat email baru yang belum dipakai akun lain.
4. Klik **Simpan Email**. Gunakan email baru pada login berikutnya.

### 3.3 Mengganti Kata Sandi (`/user-management/account/security`)
1. Buka tab **Security**.
2. Pada bagian **Kata Sandi**, isi **Kata Sandi Saat Ini**, **Kata Sandi Baru**, dan **Konfirmasi Kata Sandi Baru**.
3. Simpan perubahan.

> **Penting:** Demi keamanan, setelah kata sandi berhasil diubah, Bapak/Ibu akan **otomatis keluar (logout)** dan perlu login ulang memakai kata sandi baru.

---

## 4. Modul Keanggotaan

### 4.1 Pendaftaran Anggota Baru
**Menu:** `Keanggotaan → Pendaftaran Anggota Baru` (`/keanggotaan/pendaftaran-anggota-baru`)

1. Pilih **Kategori Anggota \*** (`Biasa`, `Luar Biasa`, `Kehormatan`, `MPS`, atau `Bukan Anggota`) dan **Status Anggota \*** (`Pegawai`, `Istri`, `Suami`, `Anak`, `Meninggal`).
   - *Pilihan MPS dan Bukan Anggota kini digabung di dalam Kategori Anggota.*
2. Lengkapi **Informasi Pribadi** (`NIK *`, `Nama Lengkap *`, tempat/tanggal lahir, jenis kelamin, agama, golongan darah, status perkawinan).
   - *Sistem otomatis memeriksa duplikasi NIK sebelum menyimpan.*
3. Pada **Informasi Organisasi**:
   - Klik **Nama Cabang \***, ketik nama atau kode cabang, lalu pilih — kode cabang akan terisi otomatis.
   - Pilih **Posisi Kepengurusan \*** (`Anggota` atau `Pengurus`), **SK Pensiun**, dan **Status Kepesertaan** (dropdown: `Aktif`, `Non-Aktif`, `Pensiun`, `Meninggal`, `Berhenti`).
   - Pada kolom **Pasutri**, jika pasangan juga anggota P2TEL, tekan ikon **Cari** untuk mengambil NIK langsung dari daftar anggota (atau ketik manual bila bukan anggota P2TEL).
4. Lengkapi **Dokumen** (E-KTP, KK, NPWP) dan **Kontak & Alamat**.
   - Pilih wilayah secara berurutan: **Provinsi → Kota/Kabupaten → Kecamatan → Kelurahan/Desa**.
   - *Seluruh data wilayah diambil langsung dari database SIPATEL (34 provinsi, 514 kab/kota, 7.215 kecamatan, >80.500 kelurahan/desa).*
5. Lengkapi **Data Keuangan**, **Data BPJS**, dan **Bantuan Sosial** (opsional unggah Gambar Kondisi Tempat Tinggal, PDF/Gambar maks. **5 MB**).
6. Klik **Simpan Anggota**.

> **Catatan:** Pengisian dokumen kesediaan iuran dan data mutasi dilakukan melalui menu khusus (**Ketersediaan Iuran** dan **Mutasi Cabang**).

---

### 4.2 Pengelolaan Data
**Menu:** `Keanggotaan → Pengelolaan Data` (`/keanggotaan/pengelolaan-data`)

Digunakan untuk mencari, melihat detail lengkap anggota (`ikon mata`), **Ekspor**, **Impor**, dan memantau **Approval** perubahan.

> **Mengapa tidak ada tombol Edit dan Hapus pada baris tabel?**
> Agar setiap perubahan selalu tercatat rapi dan tervalidasi, perubahan dilakukan melalui menu khusus: **Perubahan Data Pribadi**, **Penggantian Rekening**, **Mutasi Cabang**, **Perubahan Kepengurusan**, **Pemberhentian Pengurus**, **Data Meninggal Dunia**, atau **Pengakhiran Keanggotaan**.

#### Panduan Import Data Anggota dari Excel
1. Klik tombol **Impor** di halaman Pengelolaan Data.
2. Klik **Download Template Excel** (`template_import_anggota.xlsx`).
3. Isi data sesuai format template:
   - **Field wajib:** `nik_ktp` (16 digit), `nama`, dan `tempat_lahir`.
   - **Format tanggal:** `YYYY-MM-DD` (contoh: `1960-01-01`).
   - Field opsional lainnya dapat diisi sesuai ketersediaan data.
4. Unggah kembali file (`.xlsx`, `.xls`, atau `.csv`, maksimal **5 MB** dan **1.000 baris per file**).
5. Periksa pratinjau (*preview*) data, lalu klik **Import X Data**.

> **Tips Impor:** Lakukan backup sebelum impor massal, bagi menjadi beberapa file jika lebih dari 100 baris, dan periksa duplikasi NIK karena sistem otomatis menolak NIK yang sudah terdaftar.

#### Panduan Export Data Anggota ke Excel
1. Klik tombol **Ekspor** di halaman Pengelolaan Data.
2. Pilih kolom yang ingin diekspor *(gunakan tombol **Pilih Semua** atau **Hapus Semua** untuk mempercepat)*.
   - Kolom inti (`NIK`, `Nama Anggota`, `Nama Cabang`) selalu disertakan otomatis.
3. Periksa jumlah data dan kolom terpilih, lalu unduh file Excel.

---

### 4.3 Perubahan Data Pribadi
**Menu:** `Keanggotaan → Perubahan Data Pribadi` (`/keanggotaan/perubahan-data-pribadi`)

Dilakukan dalam **3 langkah**:
1. **Cari Anggota:** Cari berdasarkan NIK atau nama anggota.
2. **Ubah Data:** Ubah hanya kolom yang perlu diperbarui (tempat/tanggal lahir, jenis kelamin, agama, alamat, kontak, nomor E-KTP/KK/NPWP, BPJS, bantuan sosial), lalu klik **Tinjau Perubahan**.
3. **Tinjau & Simpan:** Periksa tabel perbandingan data lama vs baru, isi **Alasan Perubahan (minimal 10 karakter)**, lalu klik **Simpan Perubahan**.

> **Dibatasi:** NIK, cabang, rekening bank, status kematian, dan status keanggotaan tidak dapat diubah melalui menu ini.

---

### 4.4 Penggantian Rekening
**Menu:** `Keanggotaan → Penggantian Rekening` (`/keanggotaan/penggantian-rekening`)

1. **Cari Anggota** berdasarkan NIK atau nama.
2. **Isi Rekening Baru:** Nama bank, nomor rekening, nama pemilik rekening, tanggal efektif, dan unggah dokumen pendukung (buku tabungan).
3. **Tinjau & Simpan.**

> **Aman:** Rekening lama **tidak dihapus**, melainkan tetap tersimpan sebagai riwayat (histori).

---

### 4.5 Perubahan Kepengurusan
**Menu:** `Keanggotaan → Perubahan Kepengurusan` (`/keanggotaan/perubahan-kepengurusan`)

Digunakan untuk **mengangkat**, **memindahkan**, atau **memberhentikan** jabatan kepengurusan beserta periode jabatan, nomor/tanggal SK, dan dokumen SK pengangkatan. Tidak mengubah status keanggotaan, kategori, maupun cabang anggota.

---

### 4.6 Pemberhentian Pengurus
**Menu:** `Keanggotaan → Pemberhentian Pengurus` (`/keanggotaan/pemberhentian-pengurus`)

1. Pilih pengurus aktif yang akan diberhentikan dari jabatannya.
2. Isi tanggal efektif, alasan pemberhentian, dan dokumen SK pemberhentian.
3. Tinjau dan kirim pengajuan.

> **Penting:** **Pemberhentian Pengurus ≠ Pengakhiran Keanggotaan.** Menu ini hanya mengakhiri **jabatan** — yang bersangkutan kembali menjadi anggota biasa dan status keanggotaannya tetap **aktif**.

---

### 4.7 Mutasi Cabang
**Menu:** `Keanggotaan → Mutasi Cabang` (`/mutasi-cabang`)

1. Pilih **NIK Anggota \*** (ketik NIK atau nama untuk mencari).
2. Klik **Cabang Tujuan \***, lalu ketik nama atau kode cabang tujuan untuk mencarinya dengan cepat.
3. Isi **Tanggal Mulai Mutasi \*** (tanggal efektif berlakunya mutasi).
4. Isi **Nomor Dokumen Mutasi \*** *(hanya nomor surat resmi, **tanpa upload file**)* dan **Tanggal Dokumen Mutasi \***.
5. Kirim pengajuan dan pantau statusnya pada **Riwayat Pengajuan Mutasi**.

---

### 4.8 Ketersediaan Iuran
**Menu:** `Keanggotaan → Ketersediaan Iuran` (`/keanggotaan/ketersediaan-iuran`)

1. Klik **Cari & Pilih NIK Anggota** untuk memilih anggota.
2. Masukkan **Nomor Scan Iuran \*** (contoh: `IUR/2026/000123`).
3. Unggah **File Hasil Scan Iuran \*** (format **PDF, JPG, atau PNG maks. 5 MB**).
4. Tambahkan **Catatan** jika diperlukan, lalu klik **Simpan Ketersediaan Iuran**.
5. Untuk melihat kembali file yang sudah diunggah, klik tombol **Lihat File** atau **Lihat Scan** pada tabel **Riwayat Ketersediaan Iuran**.

---

### 4.9 Data Meninggal Dunia
**Menu:** `Keanggotaan → Data Meninggal Dunia` (`/keanggotaan/entry-meninggal-dunia`)

1. Cari dan pilih **Nama / NIK Anggota \***.
2. Isi **Tanggal Meninggal Dunia \***.
3. Unggah **Surat Kematian** *(opsional, PDF/JPG/PNG maks. 5 MB)*.
4. Simpan. Status anggota otomatis diperbarui menjadi **meninggal**.

> **Penting:** Pencatatan ini **bukan** pengajuan Dana Kematian. Pengajuan santunan tetap dilakukan di menu **Pelayanan → Dana Kematian**.

---

### 4.10 Pewarisan NIK
**Menu:** `Keanggotaan → Pewarisan NIK` (`/keanggotaan/pewarisan-nik`)

Sistem Pewarisan NIK memungkinkan **NIK pensiunan tetap sama** saat diwariskan secara bergantian kepada ahli waris (`Istri`, `Suami`, atau `Anak 1/2/3`) setelah pensiunan wafat. Satu NIK dapat memiliki riwayat kepemilikan berurutan dengan penanda pemilik aktif saat ini (`is_current`).

#### Cara Melakukan Pewarisan NIK
1. Buka **Keanggotaan → Pengelolaan Data**.
2. Klik ikon **mata** (Lihat Detail) pada anggota yang sudah berstatus **Meninggal**.
3. Klik tombol **Wariskan NIK** *(hanya muncul untuk anggota berstatus meninggal)*.
4. Pilih **ahli waris**, **hubungan** (`istri` / `suami` / `anak_1` / `anak_2` / `anak_3`), dan **tanggal mulai**.
5. Simpan — riwayat pewarisan langsung tercatat dan dapat dipantau serta diekspor di halaman **Pewarisan NIK**.

#### Contoh Alur Pewarisan Berurutan
- **Tahap 1:** Budi Santoso (pensiunan) meninggal → NIK `3201123456789012` diwariskan kepada Siti Santoso (`istri`, status `Aktif`, `Current: Yes`).
- **Tahap 2:** Apabila Siti kemudian meninggal → kepemilikan Siti ditutup (`Current: No`, tanggal selesai terisi), lalu NIK yang **sama** (`3201123456789012`) dapat diwariskan kepada Joko Santoso (`anak_1`, status `Aktif`, `Current: Yes`).
- **Status Kepemilikan:** `aktif`, `non_aktif`, `meninggal`, atau `dicabut`.

---

### 4.11 Pengakhiran Keanggotaan
**Menu:** `Keanggotaan → Pengakhiran Keanggotaan` (`/keanggotaan/pengakhiran-keanggotaan`)

1. Pilih **Anggota (NIK) \***.
2. Pilih **Alasan Berhenti \*** (`Mengundurkan Diri`, `Diberhentikan`, atau `Lainnya`).
3. Isi **Tanggal Efektif Berhenti \*** *(tidak boleh di masa depan)*.
4. Isi **Nomor Dokumen \*** dan **Tanggal Dokumen \*** *(tidak boleh melebihi tanggal efektif)*.
5. Unggah **Dokumen Pendukung** *(opsional, PDF/JPG/PNG maks. 5 MB)* dan simpan.
6. Alur persetujuan: diverifikasi **PC** → diputuskan **PP**. Data historis anggota tetap dipertahankan.

---

## 5. Modul Pelayanan — Dana Kematian

**Menu:** `Pelayanan → Dana Kematian` (`/pelayanan/dana-kematian`)

### 5.1 Ketentuan Tarif & Batas Waktu
| Ketentuan | Nilai |
| --- | --- |
| **Tarif Lama** *(tanggal meninggal sebelum 1 Maret 2023)* | **Rp 1.500.000** |
| **Tarif Baru** *(tanggal meninggal sejak 1 Maret 2023)* | **Rp 2.000.000** |
| **Batas Waktu Pengajuan** *(default)* | Maksimal **4 tahun** sejak tanggal meninggal |
| **Filter Pencarian Anggota** | Hanya menampilkan status **`meninggal`** dan **`pegawai`** (anggota) |

### 5.2 Alur Proses Pengajuan Dana Kematian

```mermaid
flowchart LR
    A["1. Draft (PC)"] --> B["2. Verifikasi Pusat (PP)"]
    B -->|Revisi| A
    B -->|Setujui & Salurkan| C["3. Penyaluran"]
    C -->|Upload Bukti Serah Terima| D["4. Terima Ahli Waris"]
    D -->|Upload Laporan Cabang| E["5. Laporan"]
    E --> F["6. Selesai"]
```

1. **Draft (PC):** Input data pengajuan dan unggah dokumen wajib.
2. **Verifikasi Pusat (PP):** PP memverifikasi setiap dokumen pada tab **Dokumen**. Jika ada dokumen yang kurang tepat, pengajuan dikembalikan ke status **Perlu Koreksi Dokumen** untuk diunggah ulang oleh PC.
3. **Setujui & Salurkan (PP):** Setelah seluruh dokumen wajib terverifikasi, PP menekan tombol **Setujui & Salurkan**.
4. **Terima Ahli Waris (PC):** Isi tanggal penyerahan dana dan unggah berkas serah terima.
5. **Laporan (PC):** Unggah laporan cabang.
6. **Selesai:** Pengajuan ditutup dan sistem menampilkan penilaian kecepatan proses.

### 5.3 Daftar Dokumen Pengajuan Dana Kematian
| No | Dokumen | Wajib | Catatan Penting |
| --- | --- | :---: | --- |
| 1 | **SK Pensiun** | Ya | Jika hilang, **dapat diganti keterangan pernyataan resmi** alasan kehilangan. |
| 2 | **Akte Kematian** | Ya | Wajib memilih **Sumber Dokumen** (DisDukCapil, RS, Kecamatan, atau Lainnya beserta keterangan). |
| 3 | **Surat Keterangan / Kuasa Ahli Waris** | Ya | **Surat Keterangan Ahli Waris** untuk keluarga inti (`istri`/`suami`/`anak`), atau **Surat Kuasa Ahli Waris** untuk hubungan lainnya. Wajib dilegalisir. |
| 4 | **Kartu Keluarga Ahli Waris** | Ya | Wajib mencentang **konfirmasi garis keturunan** pada KK. |
| 5 | **E-KTP Ahli Waris** | Ya | Jika E-KTP lebih dari satu, gabungkan dalam 1 file PDF/kolase. |
| 6 | **Surat Nikah** | Ya | Wajib jika ahli waris istri/suami; jika tidak ada, **dapat diganti keterangan tertulis**. |
| 7 | **Surat Permohonan** | Ya | Surat permohonan/pengantar resmi dari cabang. |
| 8 | **Dokumen Pendukung** | Opsional | Dokumen tambahan bila ada (mis. surat keterangan domisili ahli waris). |

### 5.4 Target Waktu Proses (SLA) & Penilaian Kecepatan
| Tahap Proses | Target SLA |
| --- | --- |
| Lapor Kematian → Dokumen Lengkap | **7 hari** |
| Dokumen Lengkap → Transfer/Bayar | **14 hari** |
| Validasi PP → Transfer Dana | **3 hari** |
| Transfer Dana → Penyerahan ke Ahli Waris | **7 hari** |

Saat pengajuan berstatus **Selesai**, sistem otomatis menampilkan penilaian kecepatan berdasarkan total durasi sejak terima berkas hingga penyerahan ke ahli waris:
- **5 Bintang (`Sangat Cepat`):** ≤ 7 hari
- **4 Bintang (`Cepat`):** 8–14 hari
- **3 Bintang (`Normal`):** 15–21 hari
- **2 Bintang (`Lambat`):** 22–30 hari
- **1 Bintang (`Sangat Lambat`):** > 30 hari

### 5.5 Aturan Urutan Tanggal (WIB / Asia/Jakarta)
Untuk mencegah kesalahan data, sistem menolak:
- **Tanggal di masa depan** (termasuk Tanggal Meninggal).
- **Tanggal tahap berikutnya yang lebih awal dari tahap sebelumnya:**
  `Tanggal Meninggal ≤ Lapor Keluarga ≤ Terima Berkas Cabang ≤ Kirim ke Pusat ≤ Terima di Pusat ≤ Validasi Pusat ≤ Serah ke Ahli Waris ≤ Lapor ke Pusat`.

---

## 6. Manajemen Pengguna & Riwayat Aktivitas

Tersedia khusus untuk Administrator dan pengguna yang memiliki hak akses manajemen:

- **Pengguna (`/user-management/users`):** Tambah pengguna, atur role, dan pantau status aktif serta waktu login terakhir.
- **Role (`/user-management/roles`):** Kelola daftar peran pengguna (30 role).
- **Hak Akses (`/user-management/permissions`):** Kelola izin akses tiap modul dan aksi (44 permission).
- **Riwayat Aktivitas (`/audit-trail`):** Audit trail terpusat yang merekam waktu, pengguna, modul, aksi (`Buat`, `Ubah`, `Hapus`, `Setujui`, `Tolak`, `Verifikasi`, `Login`, `Logout`), serta perbandingan data lama/baru. Tersedia fitur filter dan **Ekspor CSV**.

---

## 7. Ketentuan Unggah Dokumen & Keamanan

### 7.1 Format & Ukuran File
| Jenis Dokumen | Format yang Didukung | Ukuran Maksimal |
| --- | --- | --- |
| Dokumen Keanggotaan, Iuran, Surat Kematian, Pengakhiran, Dana Kematian | **PDF, JPG, JPEG, PNG** | **5 MB** |
| Foto Profil (Avatar) Akun | **PNG, JPEG, GIF** | **< 1 MB** |

### 7.2 Keamanan Penyimpanan Dokumen
- Seluruh dokumen anggota dan Dana Kematian disimpan pada **bucket tertutup (private)**.
- Saat menekan tombol **Lihat File** atau **Lihat Scan**, sistem membuat tautan sementara (*signed URL*) yang berlaku selama **5 menit** dan hanya dapat dibuka oleh pengguna yang sudah login dengan hak akses yang sesuai.
- Akses antar-cabang dibatasi otomatis agar setiap Pengurus Cabang hanya mengelola data cabangnya sendiri.

---

## 8. Pemecahan Masalah Umum (Troubleshooting)

| Kendala / Pesan | Penyebab & Solusi |
| --- | --- |
| Muncul peringatan merah di Dana Kematian terkait tanggal | Pastikan **Tanggal Meninggal** dan seluruh tanggal proses tidak di masa depan serta urutannya logis (tidak lebih awal dari tahap sebelumnya). |
| Tidak bisa lanjut ke Langkah 3 di Perubahan Data Pribadi | Pastikan minimal ada 1 kolom yang diubah. Pengisian **Alasan Perubahan** (min. 10 karakter) dilakukan di Langkah 3. |
| Muncul pesan `tidak memiliki akses ke data anggota dari cabang lain` | Akun PC hanya dapat mengakses anggota di cabangnya sendiri. Bila Bapak/Ibu adalah pengurus Pusat, hubungi Administrator untuk memastikan role akun. |
| Dokumen gagal diunggah | Periksa format file (`PDF`/`JPG`/`PNG`) dan pastikan ukurannya tidak melebihi batas (**5 MB** untuk dokumen, **< 1 MB** untuk avatar). |
| Keluar otomatis setelah mengganti kata sandi | Perilaku normal demi keamanan. Silakan login kembali dengan kata sandi baru. |
| Sebagian menu sidebar tidak tampil | Hak akses menu disesuaikan dengan role akun. Hubungi Administrator bila membutuhkan akses tambahan. |

### Kontak Bantuan
Jika masih membutuhkan bantuan, silakan hubungi **Pengurus Cabang (PC)** setempat atau **Administrator SIPATEL Pusat** dengan menyertakan:
1. Nama menu/halaman tempat kendala terjadi.
2. NIK atau nama anggota terkait (bila ada).
3. Foto/tangkapan layar pesan peringatan yang muncul.

---

## 9. Lampiran Ringkas

| Menu | Alamat (URL) | Fungsi Utama |
| --- | --- | --- |
| Dasbor | `/` | Ringkasan KPI & monitoring operasional |
| Pendaftaran Anggota Baru | `/keanggotaan/pendaftaran-anggota-baru` | Tambah anggota baru |
| Pengelolaan Data | `/keanggotaan/pengelolaan-data` | Cari, lihat detail, ekspor, impor, approval |
| Perubahan Data Pribadi | `/keanggotaan/perubahan-data-pribadi` | Ubah data pribadi (3 langkah) |
| Penggantian Rekening | `/keanggotaan/penggantian-rekening` | Ganti rekening bank dengan histori |
| Perubahan Kepengurusan | `/keanggotaan/perubahan-kepengurusan` | Angkat/pindah jabatan & SK |
| Pemberhentian Pengurus | `/keanggotaan/pemberhentian-pengurus` | Hentikan jabatan (status tetap aktif) |
| Mutasi Cabang | `/mutasi-cabang` | Ajukan pindah cabang |
| Ketersediaan Iuran | `/keanggotaan/ketersediaan-iuran` | Input nomor & unggah scan iuran |
| Data Meninggal Dunia | `/keanggotaan/entry-meninggal-dunia` | Catat kematian anggota |
| Pewarisan NIK | `/keanggotaan/pewarisan-nik` | Monitor & riwayat pewarisan NIK |
| Pengakhiran Keanggotaan | `/keanggotaan/pengakhiran-keanggotaan` | Hentikan keanggotaan (PC → PP) |
| Dana Kematian | `/pelayanan/dana-kematian` | Pengajuan & penyaluran santunan |
| Pengguna / Role / Hak Akses | `/user-management/*` | Pengaturan akun & RBAC |
| Riwayat Aktivitas | `/audit-trail` | Audit trail & ekspor CSV |
| Akun Saya & Security | `/user-management/account` | Profil, avatar, email, kata sandi |
| FAQ | `/faq` | Tanya-jawab cepat ramah pengguna |
