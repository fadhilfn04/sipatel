export type FaqCategoryId =
  | 'umum'
  | 'keanggotaan'
  | 'mutasi_iuran'
  | 'dana_kematian'
  | 'akun'
  | 'keamanan';

export interface FaqCategory {
  id: FaqCategoryId;
  label: string;
  description: string;
}

export interface FaqItem {
  id: string;
  category: FaqCategoryId;
  question: string;
  answer: string;
  steps?: string[];
  note?: string;
  linkLabel?: string;
  linkHref?: string;
}

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: 'umum',
    label: 'Umum & Dasbor',
    description: 'Pengenalan SIPATEL, cara membaca ringkasan Dasbor, dan navigasi dasar.',
  },
  {
    id: 'keanggotaan',
    label: 'Keanggotaan',
    description: 'Pendaftaran, perubahan data pribadi, rekening, kepengurusan, dan pewarisan NIK.',
  },
  {
    id: 'mutasi_iuran',
    label: 'Mutasi & Iuran',
    description: 'Perpindahan cabang (mutasi) dan unggah dokumen ketersediaan iuran.',
  },
  {
    id: 'dana_kematian',
    label: 'Dana Kematian',
    description: 'Ketentuan tarif, batas waktu pengajuan, dokumen wajib, dan alur pencairan.',
  },
  {
    id: 'akun',
    label: 'Akun & Kata Sandi',
    description: 'Cara mengganti foto profil, nama, email, kata sandi, dan tampilan gelap.',
  },
  {
    id: 'keamanan',
    label: 'Dokumen & Kendala',
    description: 'Aturan unggah berkas, hak akses cabang, dan solusi kendala umum.',
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  // ── Umum & Dasbor ──────────────────────────────────────────────────────────
  {
    id: 'umum-apa-itu-sipatel',
    category: 'umum',
    question: 'Apa itu aplikasi SIPATEL?',
    answer:
      'SIPATEL adalah Sistem Informasi Persatuan Pensiunan Telkom (P2TEL) yang digunakan untuk mengelola data keanggotaan, perubahan data pribadi, penggantian rekening, mutasi cabang, dokumen ketersediaan iuran, pencatatan data meninggal dunia, pewarisan NIK, hingga pengajuan dan penyaluran Dana Kematian secara tertib dan tercatat.',
  },
  {
    id: 'umum-dasbor',
    category: 'umum',
    question: 'Apa saja informasi yang ada di halaman Dasbor?',
    answer:
      'Halaman Dasbor menampilkan ringkasan kondisi keanggotaan dan aktivitas operasional SIPATEL, seperti Total Anggota, Anggota Aktif, Nonaktif/Berhenti, Meninggal Dunia, Pengurus Aktif, Kepatuhan Iuran, Pendaftaran Baru, Mutasi Menunggu, Dana Kematian Diproses, dan Sumbangan Terkumpul. Bapak/Ibu dapat memilih rentang waktu 7 Hari, 30 Hari, 3 Bulan, 6 Bulan, atau 1 Tahun, serta menekan tombol "Perbarui Data" untuk melihat data terbaru.',
    linkLabel: 'Buka Dasbor',
    linkHref: '/',
  },
  {
    id: 'umum-tombol-hilang',
    category: 'umum',
    question: 'Mengapa sebagian menu tidak muncul di bilah samping (sidebar)?',
    answer:
      'Menu yang tampil menyesuaikan hak akses akun masing-masing pengguna (misalnya Pengurus Cabang/PC, Pengurus Pusat/PP, Keuangan, atau Administrator). Apabila Bapak/Ibu merasa seharusnya memiliki akses ke menu tertentu tetapi belum muncul, silakan hubungi Administrator SIPATEL.',
  },
  {
    id: 'umum-dark-mode',
    category: 'umum',
    question: 'Bagaimana cara mengubah tampilan menjadi Mode Gelap (Dark Mode)?',
    answer:
      'Tampilan terang atau gelap bisa diatur sesuai kenyamanan mata Bapak/Ibu agar lebih mudah dibaca.',
    steps: [
      'Klik foto profil / avatar di pojok kanan atas layar.',
      'Geser tombol "Dark Mode" ke posisi aktif (untuk mode gelap) atau nonaktif (untuk mode terang).',
    ],
  },

  // ── Keanggotaan ────────────────────────────────────────────────────────────
  {
    id: 'keanggotaan-daftar-baru',
    category: 'keanggotaan',
    question: 'Bagaimana cara mendaftarkan anggota baru?',
    answer:
      'Pendaftaran anggota baru dilakukan melalui menu Keanggotaan → Pendaftaran Anggota Baru. Sistem akan otomatis memeriksa apakah NIK sudah pernah terdaftar untuk mencegah data ganda.',
    steps: [
      'Buka menu Keanggotaan → Pendaftaran Anggota Baru.',
      'Pilih Kategori Anggota (Biasa, Luar Biasa, Kehormatan, MPS, atau Bukan Anggota) dan Status Anggota.',
      'Lengkapi kolom bertanda bintang (*) karena wajib diisi.',
      'Pada bagian Nama Cabang, ketik dan pilih cabang dari daftar (kode cabang akan terisi otomatis).',
      'Jika pasangan (suami/istri) juga anggota P2TEL, tekan ikon pencarian di kolom Pasutri untuk mengambil NIK-nya langsung, atau ketik manual bila bukan anggota P2TEL.',
      'Pilih alamat secara berurutan mulai dari Provinsi → Kota/Kabupaten → Kecamatan → Kelurahan/Desa.',
      'Klik "Simpan Anggota" untuk menyimpan.',
    ],
    linkLabel: 'Buka Pendaftaran Anggota Baru',
    linkHref: '/keanggotaan/pendaftaran-anggota-baru',
  },
  {
    id: 'keanggotaan-kategori-mps',
    category: 'keanggotaan',
    question: 'Di mana letak pilihan Status MPS dan Status Iuran saat pendaftaran?',
    answer:
      'Untuk menyederhanakan formulir pendaftaran, pilihan MPS dan Bukan Anggota kini digabung langsung di dalam dropdown "Kategori Anggota". Sementara itu, dokumen kesediaan iuran tidak lagi diisi di formulir pendaftaran melainkan dikelola terpisah melalui menu khusus "Ketersediaan Iuran".',
    linkLabel: 'Buka Ketersediaan Iuran',
    linkHref: '/keanggotaan/ketersediaan-iuran',
  },
  {
    id: 'keanggotaan-edit-hapus-tidak-ada',
    category: 'keanggotaan',
    question: 'Mengapa tombol Edit dan Hapus tidak ada di tabel Pengelolaan Data?',
    answer:
      'Menu Pengelolaan Data sengaja difokuskan untuk melihat detail, mencari, mengekspor, mengimpor, dan memantau approval data anggota. Untuk menjaga kerapian dan keamanan riwayat data, seluruh perubahan dilakukan melalui menu khusus sesuai keperluannya:',
    steps: [
      'Ubah alamat, kontak, atau dokumen pribadi → menu Perubahan Data Pribadi.',
      'Ganti bank atau nomor rekening → menu Penggantian Rekening.',
      'Pindah cabang → menu Mutasi Cabang.',
      'Ubah jabatan pengurus → menu Perubahan Kepengurusan / Pemberhentian Pengurus.',
      'Catat anggota wafat → menu Data Meninggal Dunia.',
      'Hentikan keanggotaan → menu Pengakhiran Keanggotaan.',
    ],
    linkLabel: 'Buka Pengelolaan Data',
    linkHref: '/keanggotaan/pengelolaan-data',
  },
  {
    id: 'keanggotaan-perubahan-data-pribadi',
    category: 'keanggotaan',
    question: 'Bagaimana cara mengubah data pribadi anggota?',
    answer:
      'Perubahan data pribadi (tempat/tanggal lahir, jenis kelamin, agama, alamat, nomor HP, email, E-KTP, KK, NPWP, BPJS, dan bantuan sosial) dilakukan dalam 3 langkah mudah.',
    steps: [
      'Langkah 1 (Cari Anggota): Cari berdasarkan NIK atau nama anggota.',
      'Langkah 2 (Ubah Data): Ubah hanya kolom yang perlu diperbarui, lalu klik "Tinjau Perubahan".',
      'Langkah 3 (Tinjau & Simpan): Periksa perbandingan data lama dan baru, isi Alasan Perubahan (minimal 10 karakter), lalu klik "Simpan Perubahan".',
    ],
    note: 'Data NIK, cabang, rekening bank, status kematian, dan status keanggotaan tidak dapat diubah melalui menu ini.',
    linkLabel: 'Buka Perubahan Data Pribadi',
    linkHref: '/keanggotaan/perubahan-data-pribadi',
  },
  {
    id: 'keanggotaan-penggantian-rekening',
    category: 'keanggotaan',
    question: 'Bagaimana cara mengganti nomor rekening anggota? Apakah rekening lama hilang?',
    answer:
      'Tidak. Rekening lama tetap tersimpan rapi sebagai riwayat (histori) di sistem sehingga aman untuk keperluan penelusuran di kemudian hari.',
    steps: [
      'Buka menu Keanggotaan → Penggantian Rekening.',
      'Cari dan pilih anggota berdasarkan NIK atau nama.',
      'Isi nama bank baru, nomor rekening baru, nama pemilik rekening, dan tanggal efektif.',
      'Unggah dokumen pendukung berupa foto/scan buku tabungan.',
      'Tinjau perubahan dan kirim pengajuan.',
    ],
    linkLabel: 'Buka Penggantian Rekening',
    linkHref: '/keanggotaan/penggantian-rekening',
  },
  {
    id: 'keanggotaan-beda-pengurus-dan-pengakhiran',
    category: 'keanggotaan',
    question: 'Apa perbedaan Pemberhentian Pengurus dengan Pengakhiran Keanggotaan?',
    answer:
      'Kedua menu ini memiliki dampak yang berbeda terhadap status anggota:',
    steps: [
      'Pemberhentian Pengurus: HANYA mengakhiri jabatan kepengurusan. Yang bersangkutan kembali menjadi anggota biasa dan status keanggotaannya tetap AKTIF.',
      'Pengakhiran Keanggotaan: Mengakhiri status keanggotaan (menjadi berhenti) berdasarkan dokumen resmi. Pengajuan diverifikasi PC dan diputuskan PP, sementara data historis tetap dipertahankan.',
    ],
    note: 'Tanggal efektif pengakhiran keanggotaan tidak boleh di masa depan, dan tanggal dokumen tidak boleh melebihi tanggal efektif.',
  },
  {
    id: 'keanggotaan-perubahan-kepengurusan',
    category: 'keanggotaan',
    question: 'Kapan saya harus menggunakan menu Perubahan Kepengurusan?',
    answer:
      'Gunakan menu Perubahan Kepengurusan saat akan mengangkat anggota menjadi pengurus baru, memindahkan jabatan pengurus, atau memperbarui masa jabatan lengkap dengan nomor, tanggal, dan dokumen SK pengangkatan.',
    linkLabel: 'Buka Perubahan Kepengurusan',
    linkHref: '/keanggotaan/perubahan-kepengurusan',
  },
  {
    id: 'keanggotaan-data-meninggal',
    category: 'keanggotaan',
    question: 'Apakah menu Data Meninggal Dunia sama dengan pengajuan Dana Kematian?',
    answer:
      'Tidak sama. Menu Data Meninggal Dunia (Entry Meninggal Dunia) hanya digunakan untuk mencatat fakta kematian anggota (tanggal meninggal dan surat kematian opsional maks. 5MB) sehingga status anggota otomatis berubah menjadi "meninggal". Untuk pengajuan pencairan santunan, tetap harus melalui menu Pelayanan → Dana Kematian.',
    linkLabel: 'Buka Data Meninggal Dunia',
    linkHref: '/keanggotaan/entry-meninggal-dunia',
  },
  {
    id: 'keanggotaan-pewarisan-nik',
    category: 'keanggotaan',
    question: 'Apa fungsi menu Pewarisan NIK?',
    answer:
      'Menu Pewarisan NIK digunakan untuk memantau dan melihat riwayat pewarisan NIK pensiunan kepada ahli waris (seperti istri, suami, atau anak), termasuk status aktif/non-aktif dan periode berlakunya. Data juga dapat diekspor sesuai kebutuhan.',
    linkLabel: 'Buka Pewarisan NIK',
    linkHref: '/keanggotaan/pewarisan-nik',
  },
  {
    id: 'keanggotaan-wilayah-tidak-muncul',
    category: 'keanggotaan',
    question: 'Bagaimana cara memilih Provinsi, Kota/Kabupaten, Kecamatan, dan Kelurahan/Desa?',
    answer:
      'Data wilayah Indonesia sudah tersimpan langsung di database SIPATEL (34 provinsi, 514 kota/kabupaten, 7.215 kecamatan, dan lebih dari 80.500 kelurahan/desa) sehingga daftar muncul cepat. Pastikan Bapak/Ibu memilih secara berurutan dari atas ke bawah: Provinsi terlebih dahulu, lalu Kota/Kabupaten, Kecamatan, dan terakhir Kelurahan/Desa.',
  },

  // ── Mutasi & Iuran ─────────────────────────────────────────────────────────
  {
    id: 'mutasi-cara-pengajuan',
    category: 'mutasi_iuran',
    question: 'Bagaimana cara mengajukan Mutasi Cabang (perpindahan anggota antar-cabang)?',
    answer:
      'Pengajuan mutasi cabang dilakukan melalui menu Keanggotaan → Mutasi Cabang.',
    steps: [
      'Cari dan pilih NIK atau nama anggota yang akan dimutasi.',
      'Klik kolom Cabang Tujuan, lalu ketik nama atau kode cabang tujuan untuk mencarinya dengan cepat.',
      'Isi Tanggal Mulai Mutasi (tanggal efektif mulai berlakunya mutasi).',
      'Isi Nomor Dokumen Mutasi dan Tanggal Dokumen Mutasi.',
      'Kirim pengajuan dan pantau statusnya di tabel Riwayat Pengajuan Mutasi.',
    ],
    note: 'Pada menu Mutasi Cabang cukup menuliskan nomor surat/dokumen resmi (tidak perlu mengunggah file).',
    linkLabel: 'Buka Mutasi Cabang',
    linkHref: '/mutasi-cabang',
  },
  {
    id: 'iuran-cara-input',
    category: 'mutasi_iuran',
    question: 'Bagaimana cara mengunggah dokumen di menu Ketersediaan Iuran?',
    answer:
      'Menu Ketersediaan Iuran digunakan untuk menyimpan nomor scan dan berkas hasil scan kesediaan iuran anggota.',
    steps: [
      'Buka menu Keanggotaan → Ketersediaan Iuran.',
      'Klik "Cari & Pilih NIK Anggota" lalu pilih anggota yang dimaksud.',
      'Masukkan Nomor Scan Iuran (contoh: IUR/2026/000123).',
      'Unggah File Hasil Scan Iuran dalam format PDF, JPG, atau PNG (maksimal 5MB).',
      'Tambahkan catatan jika diperlukan, lalu klik "Simpan Ketersediaan Iuran".',
    ],
    note: 'Setelah diunggah, klik tombol "Lihat File" atau "Lihat Scan" di tabel riwayat untuk membuka berkas dengan aman.',
    linkLabel: 'Buka Ketersediaan Iuran',
    linkHref: '/keanggotaan/ketersediaan-iuran',
  },

  // ── Dana Kematian ──────────────────────────────────────────────────────────
  {
    id: 'dakem-besaran-tarif',
    category: 'dana_kematian',
    question: 'Berapa besaran tarif santunan Dana Kematian?',
    answer:
      'Sistem menghitung besaran tarif Dana Kematian secara otomatis berdasarkan tanggal meninggal anggota:',
    steps: [
      'Tarif Lama (sebelum 1 Maret 2023): Rp 1.500.000.',
      'Tarif Baru (sejak 1 Maret 2023 dan seterusnya): Rp 2.000.000.',
    ],
    note: 'Pengurus tetap dapat melakukan penyesuaian nominal bila ada ketentuan khusus.',
    linkLabel: 'Buka Dana Kematian',
    linkHref: '/pelayanan/dana-kematian',
  },
  {
    id: 'dakem-batas-waktu',
    category: 'dana_kematian',
    question: 'Berapa batas waktu maksimal pengajuan Dana Kematian?',
    answer:
      'Secara default, batas waktu pengajuan Dana Kematian adalah maksimal 4 tahun sejak tanggal meninggal anggota. Pengajuan yang melewati batas waktu tersebut akan otomatis ditolak oleh sistem. Pengaturan batas waktu ini dapat diubah oleh Administrator Pusat melalui menu Konfigurasi di halaman Dana Kematian.',
  },
  {
    id: 'dakem-tahapan',
    category: 'dana_kematian',
    question: 'Bagaimana tahapan proses pengajuan Dana Kematian hingga selesai?',
    answer:
      'Setiap pengajuan Dana Kematian mengikuti alur berurutan yang jelas dan dapat dipantau pada tab Timeline di detail pengajuan:',
    steps: [
      '1. Draft: Pengurus Cabang (PC) mengisi data dan mengunggah seluruh dokumen wajib.',
      '2. Verifikasi Pusat: Pengurus Pusat (PP) memeriksa keabsahan setiap dokumen.',
      '3. Penyaluran: Setelah seluruh dokumen terverifikasi, PP menekan "Setujui & Salurkan".',
      '4. Terima Ahli Waris: PC menyerahkan dana ke ahli waris, mengisi tanggal penyerahan, dan mengunggah bukti serah terima.',
      '5. Laporan: PC mengunggah laporan cabang.',
      '6. Selesai: Pengajuan ditandai selesai dan dinilai kecepatan prosesnya.',
    ],
  },
  {
    id: 'dakem-pencarian-anggota',
    category: 'dana_kematian',
    question: 'Mengapa pada pencarian anggota di Dana Kematian hanya muncul status meninggal dan pegawai?',
    answer:
      'Hal ini memang dirancang demikian agar pengajuan Dana Kematian hanya memilih data anggota (pegawai) atau anggota berstatus meninggal dunia, dan tidak salah memilih data pasangan/anak.',
  },
  {
    id: 'dakem-error-tanggal',
    category: 'dana_kematian',
    question: 'Mengapa muncul pesan kesalahan urutan tanggal saat menyimpan atau menyetujui Dana Kematian?',
    answer:
      'Sistem SIPATEL menjaga agar seluruh tanggal selalu logis secara berurutan (menggunakan zona waktu WIB/Asia/Jakarta):',
    steps: [
      'Seluruh tanggal (termasuk Tanggal Meninggal) tidak boleh berada di masa depan.',
      'Tanggal tahap berikutnya tidak boleh lebih awal dari tahap sebelumnya (Tanggal Meninggal → Lapor Keluarga → Terima Berkas → Kirim ke Pusat → Terima di Pusat → Validasi Pusat → Serah ke Ahli Waris → Lapor ke Pusat).',
    ],
    note: 'Jika muncul notifikasi merah di pojok kanan bawah, silakan periksa dan perbaiki tanggal yang disebut pada pesan tersebut.',
  },
  {
    id: 'dakem-dokumen-revisi',
    category: 'dana_kematian',
    question: 'Apa yang harus dilakukan jika dokumen Dana Kematian perlu direvisi?',
    answer:
      'Apabila Pengurus Pusat menolak salah satu dokumen, status pengajuan berubah menjadi "Perlu Koreksi Dokumen". Pengurus Cabang cukup membuka kembali pengajuan tersebut, mengunggah ulang dokumen yang diminta dengan benar, lalu mengirimkannya kembali ke Verifikasi Pusat.',
  },

  // ── Akun & Kata Sandi ──────────────────────────────────────────────────────
  {
    id: 'akun-ganti-avatar-nama',
    category: 'akun',
    question: 'Bagaimana cara mengganti nama atau foto profil (avatar)?',
    answer:
      'Bapak/Ibu dapat memperbarui nama dan foto profil sendiri kapan saja.',
    steps: [
      'Klik foto profil di pojok kanan atas, lalu pilih "Akun Saya".',
      'Klik "Lampirkan Gambar" untuk memilih foto (format PNG, JPEG, atau GIF, ukuran di bawah 1MB).',
      'Ubah kolom Nama jika diperlukan.',
      'Klik "Simpan Profil". Foto profil baru akan langsung muncul di pojok kanan atas.',
    ],
    linkLabel: 'Buka Akun Saya',
    linkHref: '/user-management/account',
  },
  {
    id: 'akun-ganti-email',
    category: 'akun',
    question: 'Bagaimana cara mengganti alamat email akun?',
    answer:
      'Pengguna dapat mengganti alamat email login secara mandiri melalui halaman Keamanan Akun.',
    steps: [
      'Klik foto profil di pojok kanan atas, pilih "Akun Saya", lalu pindah ke tab "Security" (atau klik "Ubah Password").',
      'Pada bagian Email, klik tombol "Ubah Email".',
      'Masukkan alamat email baru yang belum digunakan oleh akun lain.',
      'Klik "Simpan Email". Gunakan email baru tersebut pada login berikutnya.',
    ],
    linkLabel: 'Buka Keamanan Akun',
    linkHref: '/user-management/account/security',
  },
  {
    id: 'akun-ganti-password',
    category: 'akun',
    question: 'Bagaimana cara mengganti kata sandi (password)?',
    answer:
      'Bapak/Ibu dapat mengganti kata sandi melalui menu Keamanan Akun.',
    steps: [
      'Klik foto profil di pojok kanan atas, lalu pilih "Ubah Password".',
      'Masukkan Kata Sandi Saat Ini, Kata Sandi Baru, dan Konfirmasi Kata Sandi Baru.',
      'Simpan perubahan.',
    ],
    note: 'Demi keamanan, setelah kata sandi berhasil diubah, Bapak/Ibu akan otomatis keluar (logout) dan perlu login ulang menggunakan kata sandi baru.',
    linkLabel: 'Buka Ubah Password',
    linkHref: '/user-management/account/security',
  },

  // ── Dokumen & Kendala ──────────────────────────────────────────────────────
  {
    id: 'keamanan-format-file',
    category: 'keamanan',
    question: 'Apa saja format dan batas ukuran file yang diperbolehkan saat mengunggah dokumen?',
    answer:
      'Agar proses unggah cepat dan file mudah dibuka oleh pemeriksa, harap ikuti ketentuan berikut:',
    steps: [
      'Dokumen anggota, ketersediaan iuran, surat kematian, dan dokumen pengakhiran: format PDF, JPG, atau PNG dengan ukuran maksimal 5 MB.',
      'Foto profil (avatar) akun: format PNG, JPEG, atau GIF dengan ukuran di bawah 1 MB.',
    ],
  },
  {
    id: 'keamanan-file-aman',
    category: 'keamanan',
    question: 'Apakah dokumen yang saya unggah aman dan tidak bisa dibuka sembarang orang?',
    answer:
      'Ya. Seluruh dokumen anggota dan Dana Kematian disimpan di penyimpanan tertutup (private). Saat Bapak/Ibu menekan tombol "Lihat File" atau "Lihat Scan", sistem membuat tautan sementara yang hanya berlaku selama 5 menit dan hanya dapat diakses oleh pengguna yang sudah login serta memiliki hak akses sesuai cabangnya.',
  },
  {
    id: 'keamanan-akses-cabang-lain',
    category: 'keamanan',
    question: 'Mengapa muncul pesan "Anda tidak memiliki akses ke data anggota dari cabang lain" atau "Akun belum terhubung dengan data cabang"?',
    answer:
      'Pesan ini merupakan perlindungan keamanan agar setiap Pengurus Cabang (PC) hanya mengelola data anggota di cabangnya sendiri. Jika Bapak/Ibu merupakan pengurus Pusat atau admin cabang yang seharusnya memiliki akses, silakan hubungi Administrator SIPATEL untuk memastikan role akun atau hubungan cabang anggota sudah sesuai.',
  },
  {
    id: 'keamanan-audit-trail',
    category: 'keamanan',
    question: 'Apakah setiap perubahan data dan aktivitas login tercatat?',
    answer:
      'Ya. Untuk menjaga akuntabilitas, seluruh aktivitas penting (login, logout, tambah, ubah, hapus, setujui, tolak, dan verifikasi) tercatat secara otomatis di menu Manajemen Pengguna → Riwayat Aktivitas lengkap dengan waktu, nama pengguna, modul, dan perubahannya.',
  },
  {
    id: 'keamanan-bantuan-lanjut',
    category: 'keamanan',
    question: 'Apa yang harus saya lakukan jika masih mengalami kendala saat menggunakan SIPATEL?',
    answer:
      'Jika Bapak/Ibu masih menemukan kesulitan, jangan ragu untuk menghubungi Pengurus Cabang (PC) setempat atau Administrator SIPATEL Pusat dengan menyertakan informasi berikut agar penanganan lebih cepat:',
    steps: [
      'Nama menu atau halaman tempat kendala terjadi.',
      'NIK atau nama anggota yang sedang diproses (jika ada).',
      'Foto/tangkapan layar pesan peringatan yang muncul di layar.',
    ],
  },
];
