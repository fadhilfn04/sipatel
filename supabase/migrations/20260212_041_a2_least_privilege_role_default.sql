-- =====================================================
-- MIGRATION 041 (DRAFT — MENUNGGU PERSETUJUAN, JANGAN DIEKSEKUSI):
-- A2 Least-Privilege Role Default & Aktivasi Admin
-- =====================================================
-- Tujuan (keputusan user Fase 1):
--   "Akun baru tidak boleh langsung mendapatkan permission operasional.
--    Evaluasi mekanisme aktivasi/verifikasi admin dan role default dengan
--    prinsip least privilege. Jangan mengubah permission akun lama secara
--    massal."
--
-- Desain yang diusulkan (2 bagian, dapat disetujui terpisah):
--
-- Bagian A: Role default baru "pendaftar" — tanpa permission operasional.
--   - User signup (credentials) mendapat role "pendaftar" (0 permission)
--     → dapat LOGIN tetapi TIDAK dapat mengakses modul apa pun (menu
--     sidebar kosong, API 403) sampai admin menaikkan perannya.
--   - Role "user" LAMA tidak diubah (38 akun existing tetap utuh).
--   - isDefault dipindahkan dari "user" → "pendaftar" (hanya berdampak
--     pada SIGNUP BARU — tidak mengubah role akun existing).
--
-- Bagian B: Notifikasi admin saat signup baru (opsional).
--   - Trigger AFTER INSERT pada "User" dengan status ACTIVE → insert ke
--     notifications utk role administrator (agar admin tahu ada pendaftar
--     baru yang perlu dinaikkan perannya / diverifikasi).
--
-- Sifat: idempotent, additive, TIDAK mengubah data akun lama.
-- =====================================================

-- ── Bagian A: role "pendaftar" (0 permission, default utk signup baru) ──

INSERT INTO "UserRole" (id, slug, name, description, "isProtected", "isDefault", "createdAt")
VALUES (
  gen_random_uuid(),
  'pendaftar',
  'Pendaftar (Menunggu Verifikasi)',
  'Role default untuk signup mandiri — TANPA permission operasional. Admin menaikkan peran setelah verifikasi.',
  true,
  false,
  NOW()
)
ON CONFLICT (slug) DO NOTHING;

-- Pindahkan isDefault → hanya berlaku untuk signup baru (akun lama tidak tersentuh).
UPDATE "UserRole" SET "isDefault" = false WHERE slug = 'user';
UPDATE "UserRole" SET "isDefault" = true WHERE slug = 'pendaftar';

-- ── Bagian B (OPSIONAL — dapat dilewati): notifikasi admin saat signup ──
-- Dikomentari sampai disetujui (butuh tabel notifications di skema public).
-- CREATE OR REPLACE FUNCTION notify_admin_on_signup() RETURNS trigger AS $$
-- BEGIN
--   INSERT INTO notifications (title, message, type, category, event_type, link, metadata)
--   VALUES (
--     'Pendaftar Baru Menunggu Verifikasi',
--     'User "' || NEW.email || '" baru mendaftar. Naikkan peran atau verifikasi di menu Manajemen Pengguna.',
--     'info', 'system', 'user_signup_pending',
--     '/user-management/users',
--     jsonb_build_object('user_id', NEW.id, 'email', NEW.email)
--   );
--   RETURN NEW;
-- END;
-- $$ LANGUAGE plpgsql;
-- CREATE TRIGGER trg_notify_admin_on_signup AFTER INSERT ON "User"
--   FOR EACH ROW WHEN (NEW.status = 'ACTIVE') EXECUTE FUNCTION notify_admin_on_signup();

-- =====================================================
-- Verifikasi pasca-eksekusi (jalankan manual):
-- SELECT slug, name, "isDefault" FROM "UserRole" WHERE "isDefault" = true;
-- → harus: 'pendaftar'
-- SELECT COUNT(*) FROM "UserRolePermission" urp
--   JOIN "UserRole" r ON urp."roleId" = r.id WHERE r.slug = 'pendaftar';
-- → harus: 0
-- =====================================================

-- =====================================================
-- ROLLBACK:
-- UPDATE "UserRole" SET "isDefault" = true WHERE slug = 'user';
-- UPDATE "UserRole" SET "isDefault" = false WHERE slug = 'pendaftar';
-- DELETE FROM "UserRole" WHERE slug = 'pendaftar';  -- aman: 0 permission, 0 user
-- =====================================================
