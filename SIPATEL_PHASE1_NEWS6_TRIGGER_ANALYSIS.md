# FASE 1 — Analisis NEW-6: Trigger `trg_auto_update_member_status` vs Desain Migration 031

> **Status: ANALISIS SAJA — trigger & kondisi existing TIDAK diubah** (sesuai instruksi).
> Bukti: definisi trigger/function (read-only), penelusuran kode, dan 4 query agregat
> read-only (`scripts/verify-phase1-news6-consistency.ts`).

---

## 1. Dua Penulis `anggota.status_anggota = 'meninggal'`

| # | Penulis | Lokasi | Waktu Eksekusi | Guard |
|---|---|---|---|---|
| W1 | `markAnggotaMeninggal()` — `lib/server/anggota-kematian-service.ts` | Dipanggil `POST /api/anggota-kematian` (entry baru) & `PUT /api/anggota-kematian/[id]` (update) | **Saat registrasi Data Meninggal Dunia** | `neq('status_anggota','meninggal')` — idempotent |
| W2 | Trigger `trg_auto_update_member_status` → `auto_update_member_status_on_claim_complete()` | DB, `AFTER UPDATE OF status_proses ON dana_kematian` | **Saat klaim dakem menjadi `selesai`** (akhir workflow) | `NEW='selesai' AND OLD!='selesai'` + `anggota.status_anggota!='meninggal'` — juga idempotent |

Tidak ada penulis lain (grep menyeluruh: batch-import/import menulis nilai dari file; signup default `'pegawai'`; perubahan-data pribadi mengunci field status — hanya W1 & W2).

## 2. Desain yang Terdokumentasi (migration 031 + docs/entry-meninggal-dunia-audit.md)

- `anggota_kematian` = **single source of truth** fakta kematian level anggota (tanggal meninggal + surat kematian), 1:1 per anggota.
- Sinkronisasi status ke `'meninggal'` terjadi **saat entry kematian didaftarkan** (W1).
- Pengajuan Dakem **prefill** dari entry kematian (reuse data & dokumen).
- Entry kematian TIDAK PERNAH membuat baris dana_kematian.

Trigger W2 **tidak terdokumentasi di migration mana pun** (dibuat manual) dan menambah titik sinkronisasi KEDUA dengan timing berbeda.

## 3. Bukti Kondisi Data Aktual (read-only, 2026-02-12)

| Pemeriksaan | Hasil |
|---|---|
| Anggota `status_anggota='meninggal'` (aktif) | 3 |
| — di antaranya **TANPA** entry `anggota_kematian` | **2** |
| Klaim dakem `selesai` yang anggotanya **TANPA** entry kematian | **2** |
| Entry `anggota_kematian` | 1 |
| Jejak `audit_log` perubahan `status_anggota` anggota | 0 (perubahan terjadi sebelum 036 aktif) |

**Kesimpulan terbukti:** dari 3 anggota meninggal, 2 statusnya di-set **hanya oleh trigger W2** (klaim selesai) **tanpa fakta kematian tercatat** — tanpa tanggal meninggal level anggota, tanpa surat kematian, dan `status_keanggotaan` tetap `'aktif'`. Hanya 1 anggota mengikuti alur terdokumentasi.


## 4. Analisis Skenario

| Skenario | Urutan | Hasil | Masalah? |
|---|---|---|---|
| A. Alur normal (entry dulu) | Entry kematian (W1 → meninggal) → klaim → selesai (W2 no-op) | Konsisten; tidak ada double-update | ✅ Tidak |
| B. Klaim tanpa entry kematian | Klaim dibuat (POST hanya cek `status_keanggotaan='aktif'`, **tidak cek entry kematian**) → selesai → W2 set meninggal | **Anggota 'meninggal' tanpa fakta kematian**; prefill 031 tidak terjadi; NIK-pewarisan menjadi eligible tanpa surat kematian; guard modul lain membaca status tanpa sumber | 🔴 Ya — **terjadi 2× di data aktual** |
| C. Klaim dibatalkan/ditolak | Tidak ada perubahan status | — | ✅ Tidak |
| D. Klaim manual (`anggota_id` NULL) | Trigger mencocokkan 0 baris | No-op | ✅ Tidak |
| E. Entry kematian setelah klaim selesai | W1 no-op (sudah meninggal), fakta kini tercatat | Pulih konsisten | ✅ Tidak |

**"Kapan status seharusnya berubah?"** — menurut desain terdokumentasi (031): **saat fakta kematian didaftarkan (W1)**, bukan saat klaim selesai. Status anggota adalah *fakta*, bukan *hasil proses administratif klaim*. W2 adalah safety-net tak terdokumentasi yang tidak sinkron dengan desain.

**"Apakah terjadi double update?"** — Tidak pernah double-write aktual (keduanya idempotent & saling guard), tetapi terjadi **inkonsistensi sumber data** (Skenario B) yang sudah terwujud di data.

## 5. Opsi Penyelesaian (keputusan bisnis — TIDAK dieksekusi sekarang)

| Opsi | Tindakan | Konsekuensi |
|---|---|---|
| **1 (Rekomendasi)** — kembali ke desain 031 | Nonaktifkan W2 (`DROP TRIGGER`) + **guard API**: klaim dakem tidak boleh mencapai `selesai` bila anggota belum punya entry kematian (validasi transisi ke `selesai` di PUT/verify) + backfill entry kematian untuk 2 anggota Skenario B (dari `tanggal_meninggal` klaim) | 1 sumber kebenaran; fakta selalu tercatat; pewarisan NIK berdasar dokumen. Perlu UAT alur PC/PP. Rollback: re-CREATE trigger (definisi tersimpan di laporan) |
| 2 — pertahankan W2 sbg safety-net | Biarkan W2 aktif; **formalkan ke file migration**; tambahkan guard entry kematian seperti Opsi 1 agar Skenario B tak terulang | Dua titik sinkron tetap ada (idempotent) namun terdokumentasi; inkonsistensi tertutup guard |
| 3 — status quo penuh | Tidak ada perubahan | Skenario B dapat terulang; desain 031 (prefill) makin jarang terpakai |

**Rekomendasi teknis:** Opsi 1 atau 2 — keduanya menutup Skenario B; pembedanya hanya apakah safety-net dipertahankan. Penghapusan trigger & backfill **menunggu persetujuan bisnis** (menyentuh alur "meninggal dunia"; backfill menambah 2 entry data historis, tidak mengubah data klaim).

## 6. Formalisasi Drift (tanpa risiko — disarankan apa pun opsinya)

Seluruh object untracked (W2, `dana_kematian_status_log`, `log_dana_kematian_status_change`, `transfer_nik`, 8 kolom dakem, dst.) perlu **diformalisasi ke file migration deklaratif** (CREATE OR REPLACE sesuai kondisi existing) agar repo = sumber kebenaran skema — tidak mengubah perilaku. Disiapkan di Fase 2.

---

## 7. ADDENDUM — Investigasi Lanjutan (sesuai instruksi Fase 1, READ-ONLY)

> Script: `scripts/verify-phase1-news6-deep.ts`. **Trigger TIDAK diubah** (pertahankan
> kondisi existing, sesuai keputusan). Migration 031 TIDAK dijadikan satu-satunya
> acuan business rule.

### 7.1 Bisnis 2 anggota 'meninggal' tanpa entry kematian — TERINVESTIGASI

| Aspek | Anggota A | Anggota B |
|---|---|---|
| Klaim dakem | `b8f09a2d…` (selesai) | `9238ae6b…` (selesai) |
| `tanggal_meninggal` di klaim | 2026-07-26 | 2023-07-05 |
| `file_surat_kematian` ada? | ✅ ya | ✅ ya |
| `file_sk_pensiun` ada? | ✅ ya | ✅ ya |
| Riwayat transisi | dilaporkan→proses_pusat→penyaluran→selesai | sama |
| Actor role tercatat | cabang | cabang |
| Durasi antar transisi | ±2 menit | ±8 jam (3 hari klaim) |
| `anggota.updated_at` == waktu klaim `selesai`? | **PERSIS SAMA (11:30:21.154Z)** | **PERSIS SAMA (15:33:05.926Z)** |

**Temuan:**
1. **Kedua anggota berstatus 'meninggal' murni karena trigger W2** — timestamp anggota.updated_at identik dengan momen klaim `selesai` (bukti matematis, bukan asumsi).
2. **Klaim kedua-duanya memuat bukti yang memadai** (tanggal meninggal + surat kematian + SK pensiun tersimpan di tabel `dana_kematian`) — sehingga data kematian *ada*, hanya tidak direkam dalam tabel `anggota_kematian` (proses "Data Meninggal Dunia" tidak dijalankan dulu). Bukti untuk backfill **tersedia di level klaim** — backfill tetap **ditunda sampai disetujui** sesuai instruksi.
3. Riwayar transisi memakai jalur `dilaporkan→proses_pusat→penyaluran→selesai` — langkah `verified` dilewati (transisi `proses_pusat→penyaluran` hanya boleh Pusat — berarti dilakukan akun Pusat/superuser saat UAT, actor_role tercatat 'cabang' dari metadata aktor lama). Durasi 2 menit → **data UAT**, bukan operasional nyata.

### 7.2 Apakah `selesai` merepresentasikan pengajuan yang disetujui? — ANALISIS JALUR

Urutan persetujuan pada workflow (dari `dana-kematian-transitions.ts` + `dakem-enforcement-rules.ts`):
1. `draft → proses_pusat` — submit Cabang (gate: dokumen wajib lengkap + periode maksimal).
2. `proses_pusat → verified / ditolak / pending_dokumen` — **hanya PUSAT** (`PUSAT_ONLY_STATUS_TARGETS`).
3. `verified → penyaluran` — **hanya PUSAT** (persetujuan manajemen + penyaluran dana).
4. `penyaluran → terima_ahli_waris → laporan → selesai` — aksi **tahap lanjut PC** (konfirmasi penyerahan, upload laporan, menyelesaikan) — bidang dibatasi `PC_LATE_STAGE_FIELDS`.

**Kesimpulan:** untuk mencapai `selesai` lewat jalur normal, pengajuan **wajib melewati approval Pusat** di tahap 2-3 (verified→penyaluran). Jadi `selesai` = "sudah disetujui Pusat, dana disalurkan, dan dilaporkan Cabang" — **ya, merepresentasikan pengajuan yang disetujui** pada jalur normal.

**Catatan celah (terdokumentasi, tanpa perubahan):**
- Jalur pintasan `penyaluran → selesai` (melewati `terima_ahli_waris`+`laporan`) **diizinkan peta transisi** — pintasan ini yang dipakai 2 klaim UAT di atas.
- Data UAT menunjukkan transisi `proses_pusat → penyaluran` dilakukan tanpa berhenti di `verified` — valid secara peta, tetapi melewati gate pengecekan `isBerkasLengkap` hanya berlaku pada gerbang `proses_pusat`, bukan `penyaluran`.
- Transisi ke `selesai` tidak memeriksa ketersediaan `anggota_kematian` — inilah akar Skenario B.

### 7.3 Rekomendasi TERVERIFIKASI (mengikuti catatan business rule Anda)

Dalam kerangka "pencatatan kematian = proses tersendiri; perubahan status mengikuti persetujuan pengajuan":

| # | Rekomendasi | Sifat |
|---|---|---|
| R1 | **Pertahankan trigger W2** (status berubah setelah workflow persetujuan selesai — selaras catatan bisnis Anda) + **formalkan definisinya ke file migration** (deklaratif, tanpa mengubah perilaku) | Fase 2 — tanpa risiko |
| R2 | **Evaluasi kewajiban entry kematian sebelum `selesai`**: tambahkan gate API di PUT/verify — klaim tidak boleh transisi ke `selesai` bila `anggota_id` terisi tetapi tidak ada baris `anggota_kematian` aktif (anggota yang kematian dicatat lewat modul P2TEL "Data Meninggal Dunia"). Mendorong pencatatan fakta tanpa mengubah urutan workflow. | **Butuh persetujuan bisnis** |
| R3 | **Pertimbangkan menutup pintasan `penyaluran → selesai`** (wajib lewat `terima_ahli_waris` → `laporan`) — mengikuti alur dokumen 03/03a UAT. | **Butuh persetujuan bisnis** |
| R4 | **Backfill 2 anggota** dari data klaim (tanggal_meninggal & surat kematian sudah ada — Q1) ke `anggota_kematian` + catat metadata "backfill dari klaim" — **menunggu persetujuan bisnis** karena menambah data historis. | Setelah R2 disetujui |
| R5 | Sinkronkan `status_keanggotaan` untuk 2 anggota tersebut (`aktif` padahal `status_anggota='meninggal'`) — cek konsistensi lintas field sebelum backfill. | Bersama R4 |

**Tidak ada perubahan trigger, W1, atau data pada tahap ini.**


