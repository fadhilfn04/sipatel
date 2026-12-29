import { ReactNode } from 'react';
import { BarChart3, HeartHandshake, Users } from 'lucide-react';
import { toAbsoluteUrl } from '@/lib/helpers';
import { Card, CardContent } from '@/components/ui/card';

const features = [
  {
    icon: Users,
    title: 'Keanggotaan',
    description:
      'Pendaftaran, pengelolaan data, mutasi cabang, kepengurusan, rekening, dan pewarisan NIK.',
  },
  {
    icon: HeartHandshake,
    title: 'Pelayanan Dana Kematian',
    description:
      'Registrasi, verifikasi berjenjang, dan pemantauan layanan dana kematian anggota.',
  },
  {
    icon: BarChart3,
    title: 'Laporan Keuangan',
    description:
      'Ringkasan dan pelaporan realisasi klaim serta kondisi keuangan secara periodik.',
  },
];

export function BrandedLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid lg:grid-cols-2 grow min-h-screen">
      <div className="flex flex-col justify-center items-center p-6 sm:p-8 lg:p-10 order-2 lg:order-1">
        <div className="flex lg:hidden items-center gap-3 mb-6">
          <img
            src={toAbsoluteUrl('/media/app/logo-p2tel.png')}
            alt="Logo P2TEL"
            className="h-10 w-auto object-contain"
          />
          <div className="leading-tight">
            <div className="text-lg font-bold tracking-tight text-foreground">
              SIPATEL
            </div>
            <div className="text-xs text-muted-foreground">
              Persatuan Pensiunan Telkom
            </div>
          </div>
        </div>
        <Card className="w-full max-w-[400px]">
          <CardContent className="p-6">{children}</CardContent>
        </Card>
      </div>

      <div
        className="hidden lg:flex relative overflow-hidden rounded-2xl border border-white/10 m-5 order-1 lg:order-2 flex-col justify-between p-10 xl:p-12 text-white"
        style={{
          background:
            'linear-gradient(145deg, #060a4a 0%, #0b1670 48%, #0e2e78 100%)',
        }}
      >
        {/* Subtle decorative grid and soft cyan glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.85) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full blur-3xl opacity-25"
          style={{ background: '#00c3ff' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 size-72 rounded-full blur-3xl opacity-15"
          style={{ background: '#38bdf8' }}
        />

        {/* Top brand mark */}
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="bg-white rounded-xl p-2 shadow-lg shadow-black/20">
            <img
              src={toAbsoluteUrl('/media/app/logo-p2tel.png')}
              alt="Logo P2TEL"
              className="h-10 w-auto object-contain"
            />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-wide text-white/95">
              P2TEL
            </div>
            <div className="text-xs text-sky-200/80">
              Persatuan Pensiunan Telkom
            </div>
          </div>
        </div>

        {/* Center copy & highlights */}
        <div className="relative z-10 my-10 space-y-8 max-w-md">
          <div className="space-y-3">
            <h2 className="text-4xl xl:text-5xl font-bold tracking-tight">
              SIPATEL
            </h2>
            <p className="text-base xl:text-lg font-medium text-sky-100">
              Sistem Informasi Persatuan Pensiunan Telkom
            </p>
            <p className="text-sm leading-relaxed text-slate-300/90">
              Platform terpadu untuk pengelolaan keanggotaan, layanan dana
              kematian, dan pelaporan keuangan P2TEL.
            </p>
          </div>

          <div className="space-y-3.5">
            {features.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="flex items-start gap-3.5 rounded-xl bg-white/[0.06] border border-white/10 p-4 backdrop-blur-sm"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/15 text-sky-300">
                  <Icon className="size-4.5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-white">
                    {title}
                  </div>
                  <div className="text-xs leading-relaxed text-slate-300/85">
                    {description}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-300/70 border-t border-white/10 pt-5">
          <span>© {new Date().getFullYear()} P2TEL</span>
          <span>Membangun Kesejahteraan • Modern & Terintegrasi</span>
        </div>
      </div>
    </div>
  );
}
