/**
 * S4 (Fase 1) — Helper konversi URL publik tersimpan → URL endpoint signed.
 * Dipakai frontend agar akses dokumen selalu melewati /api/files
 * (session + permission + signed URL), bukan URL publik langsung.
 */

/** Ekstrak bucket + path dari URL publik Supabase Storage yang tersimpan di DB. */
export function parseStorageUrl(storedUrl: string): { bucket: string; path: string } | null {
  if (!storedUrl) return null;
  try {
    const url = new URL(storedUrl);
    // Format: https://<project>.supabase.co/storage/v1/object/public/<bucket>/<path>
    const parts = url.pathname.split('/').filter(Boolean);
    // ['storage', 'v1', 'object', 'public', '<bucket>', '<folder>', '<file>']
    const publicIdx = parts.indexOf('public');
    if (publicIdx === -1 || publicIdx + 2 >= parts.length) return null;
    const bucket = parts[publicIdx + 1];
    const path = parts.slice(publicIdx + 2).join('/');
    if (!bucket || !path) return null;
    return { bucket, path };
  } catch {
    return null;
  }
}

/**
 * Konversi URL publik yang tersimpan di DB → URL endpoint /api/files.
 * Bila URL tidak dikenali (bukan URL Supabase Storage), kembalikan apa adanya.
 */
export function signedFileUrl(storedUrl: string | null | undefined): string {
  if (!storedUrl) return '';
  const parsed = parseStorageUrl(storedUrl);
  if (!parsed) return storedUrl;
  return `/api/files?bucket=${encodeURIComponent(parsed.bucket)}&path=${encodeURIComponent(parsed.path)}`;
}
