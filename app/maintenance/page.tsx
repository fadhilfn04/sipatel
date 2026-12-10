import { Metadata } from 'next';
import { Wrench } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Penangguhan Layanan',
  robots: { index: false, follow: false },
};

export default function MaintenancePage() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="text-center space-y-6 max-w-md mx-auto p-8">
        <div className="flex justify-center">
          <div className="p-4 bg-amber-500/10 rounded-full">
            <Wrench className="h-16 w-16 text-amber-500" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-foreground">
            Sistem Dalam Masa Penangguhan Layanan
          </h1>
          <p className="text-muted-foreground text-lg">
            Aplikasi SIPATEL saat ini berada dalam masa penangguhan layanan.
            Seluruh fitur dan akses dinonaktifkan hingga pemberitahuan
            selanjutnya.
          </p>
        </div>

        <div className="bg-muted/50 rounded-lg p-4 text-left space-y-2">
          <p className="text-sm font-medium text-foreground">
            Yang perlu Anda ketahui:
          </p>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
            <li>Seluruh data tersimpan aman dan tidak ada perubahan selama masa ini</li>
            <li>Layanan akan aktif kembali setelah proses administrasi selesai</li>
            <li>Untuk pertanyaan seputar reaktivasi layanan, hubungi pengembang sistem</li>
          </ul>
        </div>

        <p className="text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} SIPATEL — Sistem Informasi
          Persatuan Pensiunan Telkom
        </p>
      </div>
    </div>
  );
}
