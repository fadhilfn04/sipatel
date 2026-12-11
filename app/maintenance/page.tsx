import { Metadata } from 'next';
import { Clock, Headset, ShieldCheck, Wrench } from 'lucide-react';
import { toAbsoluteUrl } from '@/lib/helpers';
import { RefreshButton } from './refresh-button';

export const metadata: Metadata = {
  title: 'Penangguhan Layanan',
  robots: { index: false, follow: false },
};

const BRAND_IMAGE = toAbsoluteUrl('/media/images/p2tel/sipatel.png');

const INFO_ITEMS = [
  {
    icon: ShieldCheck,
    title: 'Data Anda Aman',
    description:
      'Seluruh data tersimpan aman dan tidak ada perubahan selama masa ini.',
  },
  {
    icon: Clock,
    title: 'Menunggu Reaktivasi',
    description:
      'Layanan akan aktif kembali setelah proses administrasi selesai.',
  },
  {
    icon: Headset,
    title: 'Butuh Bantuan?',
    description:
      'Untuk pertanyaan seputar reaktivasi layanan, hubungi pengelola sistem.',
  },
];

export default function MaintenancePage() {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Banner brand — hanya tampil di layar kecil */}
      <div
        className="lg:hidden relative h-40 sm:h-48 bg-cover bg-center"
        style={{ backgroundImage: `url('${BRAND_IMAGE}')` }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-primary/40 to-primary/80" />
      </div>

      {/* Panel konten */}
      <div className="relative flex flex-col order-2 lg:order-1 px-6 sm:px-10 lg:px-14 xl:px-20 py-8 lg:py-10">
        {/* Glow dekoratif */}
        <div
          className="pointer-events-none absolute -top-24 -start-24 size-96 rounded-full bg-primary/5 blur-3xl"
          aria-hidden="true"
        />

        {/* Header brand */}
        <div className="relative flex items-center gap-3.5">
          <img
            src={toAbsoluteUrl('/media/app/logo-p2tel.png')}
            alt="Logo SIPATEL"
            className="size-11 lg:size-12 max-w-none"
          />
          <div>
            <p className="text-base lg:text-lg font-bold text-foreground leading-none">
              SIPATEL
            </p>
            <p className="text-2xs lg:text-xs text-muted-foreground mt-1">
              Sistem Informasi Persatuan Pensiunan Telkom
            </p>
          </div>
        </div>

        {/* Konten utama */}
        <div className="relative flex-1 flex items-center py-10 lg:py-12">
          <div className="w-full max-w-xl space-y-7">
            <span className="inline-flex items-center gap-2.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-3.5 py-1.5 text-sm font-medium text-amber-600 dark:text-amber-400">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75 animate-ping" />
                <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
              </span>
              Penangguhan Layanan Sementara
            </span>

            <div className="space-y-4">
              <h1 className="text-3xl sm:text-4xl xl:text-[2.75rem] font-bold tracking-tight leading-tight text-foreground">
                Sistem Dalam Masa Penangguhan Layanan
              </h1>
              <p className="text-base sm:text-lg leading-relaxed text-muted-foreground">
                Aplikasi SIPATEL saat ini berada dalam masa penangguhan layanan.
                Seluruh fitur dan akses dinonaktifkan sementara hingga
                pemberitahuan selanjutnya.
              </p>
            </div>

            <ul className="space-y-4">
              {INFO_ITEMS.map((item) => (
                <li key={item.title} className="flex items-start gap-4">
                  <span className="flex items-center justify-center size-10 shrink-0 rounded-lg bg-muted text-primary">
                    <item.icon className="size-5" />
                  </span>
                  <div className="space-y-0.5 pt-1">
                    <p className="text-sm font-semibold text-foreground">
                      {item.title}
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2">
              <RefreshButton />
              <p className="text-sm text-muted-foreground">
                Coba muat ulang halaman ini secara berkala.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="relative border-t border-border pt-6">
          <p className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} SIPATEL — Sistem Informasi
            Persatuan Pensiunan Telkom
          </p>
        </div>
      </div>

      {/* Panel brand — full height di layar besar */}
      <div
        className="hidden lg:flex relative flex-col justify-end order-1 lg:order-2 bg-cover bg-center"
        style={{ backgroundImage: `url('${BRAND_IMAGE}')` }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-primary/95 via-primary/55 to-primary/15" />
        <Wrench
          className="absolute top-12 end-12 size-36 xl:size-44 text-white/10 rotate-12"
          aria-hidden="true"
        />

        <div className="relative max-w-md p-12 xl:p-16 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/70">
            P2Tel
          </p>
          <p className="text-4xl font-bold text-white">SIPATEL</p>
          <p className="text-sm leading-relaxed text-white/80">
            Terima kasih atas kesabaran dan pengertian Anda selama proses
            penangguhan layanan ini.
          </p>
          <div className="pt-2">
            <span className="block h-1 w-16 rounded-full bg-white/40" />
          </div>
        </div>
      </div>
    </div>
  );
}
