import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SAFE_USER_SELECT,
  SAFE_USER_WITH_ROLE_SELECT,
  validateDefaultRoleChange,
  validateUserDeletion,
  validateUserRoleOnCreate,
  validateUserRoleUpdate,
} from './user-management-guard';

test('SAFE_USER_SELECT & SAFE_USER_WITH_ROLE_SELECT tidak pernah memuat kolom password', () => {
  assert.equal('password' in SAFE_USER_SELECT, false);
  assert.equal('password' in SAFE_USER_WITH_ROLE_SELECT, false);
  assert.equal(SAFE_USER_SELECT.email, true);
  assert.equal(SAFE_USER_WITH_ROLE_SELECT.role, true);
});

test('validateUserRoleUpdate: menolak user mengubah role akunnya sendiri', () => {
  const res = validateUserRoleUpdate({
    actorId: 'u-1',
    actorRoleSlug: 'administrator',
    targetUserId: 'u-1',
    currentRoleId: 'r-admin',
    currentRoleSlug: 'administrator',
    nextRoleId: 'r-user',
    nextRoleSlug: 'user',
    nextStatus: 'ACTIVE',
    otherActiveAdminCount: 2,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.status, 403);
});

test('validateUserRoleUpdate: menolak non-admin menaikkan user menjadi administrator', () => {
  const res = validateUserRoleUpdate({
    actorId: 'u-mgr',
    actorRoleSlug: 'ketua-1',
    targetUserId: 'u-target',
    currentRoleId: 'r-user',
    currentRoleSlug: 'user',
    nextRoleId: 'r-admin',
    nextRoleSlug: 'administrator',
    nextStatus: 'ACTIVE',
    otherActiveAdminCount: 1,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.status, 403);
});

test('validateUserRoleUpdate: menolak penurunan peran atau nonaktif administrator terakhir', () => {
  const demote = validateUserRoleUpdate({
    actorId: 'u-other-admin',
    actorRoleSlug: 'administrator',
    targetUserId: 'u-last-admin',
    currentRoleId: 'r-admin',
    currentRoleSlug: 'administrator',
    nextRoleId: 'r-user',
    nextRoleSlug: 'user',
    nextStatus: 'ACTIVE',
    otherActiveAdminCount: 0,
  });
  assert.equal(demote.allowed, false);

  const deactivate = validateUserRoleUpdate({
    actorId: 'u-other-admin',
    actorRoleSlug: 'administrator',
    targetUserId: 'u-last-admin',
    currentRoleId: 'r-admin',
    currentRoleSlug: 'administrator',
    nextRoleId: 'r-admin',
    nextRoleSlug: 'administrator',
    nextStatus: 'INACTIVE',
    otherActiveAdminCount: 0,
  });
  assert.equal(deactivate.allowed, false);
});

test('validateUserRoleUpdate: mengizinkan admin mengubah role user lain atau admin bila masih ada admin lain', () => {
  const res = validateUserRoleUpdate({
    actorId: 'u-admin-1',
    actorRoleSlug: 'administrator',
    targetUserId: 'u-admin-2',
    currentRoleId: 'r-admin',
    currentRoleSlug: 'administrator',
    nextRoleId: 'r-pc',
    nextRoleSlug: 'pc_staff',
    nextStatus: 'ACTIVE',
    otherActiveAdminCount: 1,
  });
  assert.equal(res.allowed, true);
});

test('validateUserRoleOnCreate: hanya administrator yang boleh membuat user ber-role administrator', () => {
  assert.equal(
    validateUserRoleOnCreate({
      actorRoleSlug: 'ketua-1',
      targetRoleSlug: 'administrator',
    }).allowed,
    false,
  );
  assert.equal(
    validateUserRoleOnCreate({
      actorRoleSlug: 'administrator',
      targetRoleSlug: 'administrator',
    }).allowed,
    true,
  );
  assert.equal(
    validateUserRoleOnCreate({
      actorRoleSlug: 'ketua-1',
      targetRoleSlug: 'pc_staff',
    }).allowed,
    true,
  );
});

test('validateUserDeletion: menolak hapus diri sendiri, akun protected, dan administrator terakhir', () => {
  assert.equal(
    validateUserDeletion({
      actorId: 'u-1',
      actorRoleSlug: 'administrator',
      targetUserId: 'u-1',
      targetIsProtected: false,
      targetRoleSlug: 'administrator',
      otherActiveAdminCount: 2,
    }).allowed,
    false,
  );

  assert.equal(
    validateUserDeletion({
      actorId: 'u-1',
      actorRoleSlug: 'administrator',
      targetUserId: 'u-2',
      targetIsProtected: true,
      targetRoleSlug: 'user',
      otherActiveAdminCount: 2,
    }).allowed,
    false,
  );

  assert.equal(
    validateUserDeletion({
      actorId: 'u-1',
      actorRoleSlug: 'administrator',
      targetUserId: 'u-2',
      targetIsProtected: false,
      targetRoleSlug: 'administrator',
      otherActiveAdminCount: 0,
    }).allowed,
    false,
  );

  assert.equal(
    validateUserDeletion({
      actorId: 'u-1',
      actorRoleSlug: 'administrator',
      targetUserId: 'u-2',
      targetIsProtected: false,
      targetRoleSlug: 'administrator',
      otherActiveAdminCount: 1,
    }).allowed,
    true,
  );
});

test('validateDefaultRoleChange: role administrator tidak boleh dijadikan default signup', () => {
  assert.equal(
    validateDefaultRoleChange({ targetRoleSlug: 'administrator' }).allowed,
    false,
  );
  assert.equal(
    validateDefaultRoleChange({ targetRoleSlug: 'pendaftar' }).allowed,
    true,
  );
});
