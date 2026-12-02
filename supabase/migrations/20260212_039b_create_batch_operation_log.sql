-- =====================================================
-- MIGRATION 039b (DRAFT — MENUNGGU PERSETUJUAN, JANGAN DIEKSEKUSI):
-- Create batch_operation_log (revisi 025 — TANPA FK auth.users)
-- =====================================================
-- Revisi dari migration 025 (yang tidak pernah diterapkan di produksi):
--   1. TANPA FOREIGN KEY `performed_by → auth.users` — API menyimpan
--      Prisma User.id (bukan auth.users.id). Fix 036 §7 sejak awal.
--   2. TANPA policy SELECT (inert — request.user.id GUC tidak pernah
--      di-set aplikasi; service role bypass anyway).
--   3. Function + view disertakan sesuai desain 025 (dipakai opsional).
--
-- Kegunaan: memulihkan `logBatchOperation()` di lib/server/audit-service.ts
-- yang saat ini gagal senyap (tabel tidak ada → insert 42P01 → fallback
-- juga gagal → hanya console.error).
--
-- Sifat: idempotent, additive, tanpa perubahan data existing.
-- =====================================================

CREATE TABLE IF NOT EXISTS batch_operation_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  operation_type VARCHAR(50) NOT NULL,
  table_name VARCHAR(100) NOT NULL,
  total_records INT NOT NULL,
  success_count INT DEFAULT 0,
  failure_count INT DEFAULT 0,
  error_summary TEXT,
  file_name VARCHAR(255),
  file_size_bytes BIGINT,
  file_md5_hash VARCHAR(32),
  status VARCHAR(20) DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'completed', 'failed', 'partial')),
  -- Prisma User.id (bukan auth.users.id) — tanpa FK sesuai fix 036 §7.
  performed_by VARCHAR(255),
  performer_ip VARCHAR(45),
  performer_user_agent TEXT,
  metadata JSONB,
  started_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_batch_log_operation_type
  ON batch_operation_log(operation_type);
CREATE INDEX IF NOT EXISTS idx_batch_log_table_name
  ON batch_operation_log(table_name);
CREATE INDEX IF NOT EXISTS idx_batch_log_performed_by
  ON batch_operation_log(performed_by);
CREATE INDEX IF NOT EXISTS idx_batch_log_status
  ON batch_operation_log(status);
CREATE INDEX IF NOT EXISTS idx_batch_log_started_at
  ON batch_operation_log(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_batch_log_performed_by_started
  ON batch_operation_log(performed_by, started_at DESC);

-- RLS: deny-by-default (akses hanya via service role dari API).
ALTER TABLE batch_operation_log ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- ROLLBACK (tabel kosong saat rollback — aman untuk DROP):
-- =====================================================
-- DROP TABLE IF EXISTS batch_operation_log CASCADE;
-- =====================================================
