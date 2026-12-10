import { NextFetchEvent, NextRequest, NextResponse } from 'next/server';
import { withAuth } from 'next-auth/middleware';
import type { NextRequestWithAuth } from 'next-auth/middleware';

/**
 * MAINTENANCE MODE — penangguhan layanan menyeluruh (halaman + API).
 *
 * Aktif ketika env MAINTENANCE_MODE === 'true':
 *  - Semua halaman redirect ke /maintenance (halaman statis, tanpa DB/auth).
 *  - Semua route API (kecuali /api/health) balik 503 JSON { error }.
 *  - /api/health tetap hidup agar monitoring uptime tidak false-alarm.
 *
 * Bypass (khusus pemilik sistem): set env MAINTENANCE_BYPASS_TOKEN, lalu buka
 * `/?bypass=<TOKEN>` sekali — middleware memasang cookie httpOnly (masa aktif
 * 30 hari) dan seluruh akses berjalan normal kembali (halaman maupun API).
 *
 * Nonaktifkan: set MAINTENANCE_MODE selain 'true' (atau kosongkan), lalu
 * redeploy. Perubahan env di Vercel memang memerlukan redeploy agar nilai
 * barunya terbaca oleh middleware.
 */

const MAINTENANCE_PATH = '/maintenance';
const BYPASS_COOKIE = 'maintenance_bypass';
const BYPASS_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 hari

const authMiddleware = withAuth(
  function middleware() {
    // Add custom logic here if needed
    return;
  },
  {
    callbacks: {
      authorized: async ({ token }) => {
        // Allow access if logged in
        return !!token;
      },
    },
    pages: {
      signIn: '/signin',
    },
  },
);

export default async function middleware(req: NextRequest, event: NextFetchEvent) {
  const maintenanceOn = process.env.MAINTENANCE_MODE === 'true';
  const bypassToken = process.env.MAINTENANCE_BYPASS_TOKEN;
  const pathname = req.nextUrl.pathname;

  // ── Maintenance mode aktif ─────────────────────────────────────────
  if (maintenanceOn) {
    // Bypass pemilik: ?bypass=<TOKEN> → pasang cookie, lanjut seperti normal.
    if (bypassToken) {
      const provided = req.nextUrl.searchParams.get('bypass');
      if (provided && provided === bypassToken) {
        const url = req.nextUrl.clone();
        url.searchParams.delete('bypass');
        const res = NextResponse.redirect(url);
        res.cookies.set(BYPASS_COOKIE, bypassToken, {
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
          path: '/',
          maxAge: BYPASS_COOKIE_MAX_AGE,
        });
        return res;
      }
      if (req.cookies.get(BYPASS_COOKIE)?.value === bypassToken) {
        // Bypass hanya melewati gate maintenance — auth tetap berlaku
        // (pemilik tetap harus login untuk mengakses halaman/API terproteksi).
        return authMiddleware(req as NextRequestWithAuth, event);
      }
    }

    // Health check tetap hidup selama maintenance.
    if (pathname === '/api/health') {
      return NextResponse.next();
    }

    // Halaman maintenance itu sendiri tetap dapat diakses.
    if (pathname === MAINTENANCE_PATH) {
      return NextResponse.next();
    }

    // API → 503 JSON (bukan redirect) agar klien/polling berhenti bersih.
    if (pathname.startsWith('/api/')) {
      const res = NextResponse.json(
        { error: 'Sistem dalam masa penangguhan layanan.' },
        { status: 503 },
      );
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    // Halaman → arahkan ke /maintenance tanpa query string.
    const url = req.nextUrl.clone();
    url.pathname = MAINTENANCE_PATH;
    url.search = '';
    return NextResponse.redirect(url);
  }

  // ── Mode normal ────────────────────────────────────────────────────
  // Saat maintenance off, halaman /maintenance tidak relevan → beranda.
  if (pathname === MAINTENANCE_PATH) {
    const url = req.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }

  // Perilaku auth standar (tidak berubah dari sebelumnya).
  return authMiddleware(req as NextRequestWithAuth, event);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth (auth API routes)
     * - signin, signup, reset-password, verify-email (public auth pages)
     * - unauthorized (public error page)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!api/auth|signin|signup|reset-password|verify-email|unauthorized|_next/static|_next/image|favicon.ico|.*\\..*$|.*\\.svg$).*)',
  ],
};
