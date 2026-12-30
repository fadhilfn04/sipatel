'use client';

import { Fragment, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  RotateCcw,
  Search,
  UserCircle,
} from 'lucide-react';
import { PERMISSIONS } from '@/lib/rbac';
import { Anggota } from '@/lib/supabase';
import { signedFileUrl } from '@/lib/utils/signed-file-url';
import { ProtectedRoute } from '@/components/rbac/protected-route';
import { MemberSearchModal } from '@/components/anggota/MemberSearchModal';
import { ToastNotification } from '@/components/anggota/ToastNotification';
import { Container } from '@/components/common/container';
import { Toolbar, ToolbarHeading } from '@/layouts/demo1/toolbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { FileUpload } from '@/components/ui/FileUpload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';

interface KetersediaanIuranRecord {
  id: string;
  anggota_id: string;
  nik: string;
  nama_anggota: string;
  kode_cabang: string | null;
  nama_cabang: string | null;
  nomor_scan_iuran: string;
  file_scan_iuran: string;
  catatan: string | null;
  created_by_name: string | null;
  created_at: string;
}

function KetersediaanIuranContent() {
  const [selectedAnggota, setSelectedAnggota] = useState<Anggota | null>(null);
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  const [nomorScanIuran, setNomorScanIuran] = useState('');
  const [fileScanIuran, setFileScanIuran] = useState('');
  const [catatan, setCatatan] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [records, setRecords] = useState<KetersediaanIuranRecord[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listSearch, setListSearch] = useState('');

  const [toast, setToast] = useState<{
    show: boolean;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({ show: false, message: '', type: 'success' });

  const showToast = (
    message: string,
    type: 'success' | 'error' | 'info' = 'success',
  ) => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 4500);
  };

  const fetchRecords = async (keyword = '') => {
    setIsLoadingList(true);
    try {
      const params = new URLSearchParams();
      params.set('limit', '50');
      if (keyword.trim()) {
        params.set('search', keyword.trim());
      }
      const res = await fetch(`/api/ketersediaan-iuran?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Gagal memuat riwayat ketersediaan iuran');
      }
      setRecords(json.data || []);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Gagal memuat riwayat',
        'error',
      );
    } finally {
      setIsLoadingList(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchRecords(listSearch);
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listSearch]);

  const handleReset = () => {
    setSelectedAnggota(null);
    setNomorScanIuran('');
    setFileScanIuran('');
    setCatatan('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedAnggota) {
      showToast('Pilih NIK anggota terlebih dahulu.', 'error');
      return;
    }
    if (!nomorScanIuran.trim()) {
      showToast('Nomor scan iuran wajib diisi.', 'error');
      return;
    }
    if (!fileScanIuran.trim()) {
      showToast('File hasil scan iuran wajib diunggah.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/ketersediaan-iuran', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anggota_id: selectedAnggota.id,
          nomor_scan_iuran: nomorScanIuran.trim(),
          file_scan_iuran: fileScanIuran.trim(),
          catatan: catatan.trim() || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Gagal menyimpan ketersediaan iuran.');
      }

      showToast(
        `Dokumen ketersediaan iuran untuk ${selectedAnggota.nama_anggota} berhasil disimpan.`,
        'success',
      );
      handleReset();
      fetchRecords(listSearch);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Gagal menyimpan data.',
        'error',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <Fragment>
      <Container>
        <Toolbar>
          <ToolbarHeading
            title="Ketersediaan Iuran"
            description="Input nomor scan dan unggah berkas hasil scan kesediaan iuran anggota"
          />
        </Toolbar>
      </Container>

      <Container>
        <div className="grid gap-5 lg:gap-7.5">
          {/* Form Upload Ketersediaan Iuran */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="size-5" />
                Input Dokumen Ketersediaan Iuran
              </CardTitle>
              <CardDescription>
                Pilih NIK anggota, masukkan nomor scan iuran, lalu unggah file
                hasil scan (PDF, JPG, atau PNG maksimal 5MB).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Pemilihan NIK */}
                <div className="space-y-2">
                  <Label>
                    NIK Anggota <span className="text-destructive">*</span>
                  </Label>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setSearchModalOpen(true)}
                      disabled={isSubmitting}
                      className="w-full sm:w-auto justify-start"
                    >
                      <Search className="mr-2 h-4 w-4" />
                      {selectedAnggota
                        ? `${selectedAnggota.nik} — ${selectedAnggota.nama_anggota}`
                        : 'Cari & Pilih NIK Anggota'}
                    </Button>
                    {selectedAnggota && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedAnggota(null)}
                        disabled={isSubmitting}
                      >
                        Ganti
                      </Button>
                    )}
                  </div>

                  {selectedAnggota && (
                    <div className="mt-2 rounded-lg border bg-muted/40 p-4">
                      <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                        <UserCircle className="size-4" />
                        Anggota Terpilih
                      </p>
                      <div className="grid gap-3 sm:grid-cols-3 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground">NIK</p>
                          <p className="font-mono font-medium">
                            {selectedAnggota.nik}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Nama</p>
                          <p className="font-medium">
                            {selectedAnggota.nama_anggota}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Cabang</p>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">
                              {selectedAnggota.nama_cabang || '-'}
                            </span>
                            {selectedAnggota.kode_cabang && (
                              <Badge variant="outline" className="font-mono text-xs">
                                {selectedAnggota.kode_cabang}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Nomor Scan Iuran */}
                <div className="space-y-2">
                  <Label htmlFor="nomor_scan_iuran">
                    Nomor Scan Iuran <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="nomor_scan_iuran"
                    placeholder="Contoh: IUR/2026/000123"
                    maxLength={120}
                    value={nomorScanIuran}
                    onChange={(e) => setNomorScanIuran(e.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>

                {/* Upload File Hasil Scan Iuran */}
                <div className="space-y-2">
                  <FileUpload
                    label="File Hasil Scan Iuran * (PDF, JPG, atau PNG maks. 5MB)"
                    bucket="anggota"
                    folder="dokumen-iuran"
                    value={fileScanIuran}
                    onChange={setFileScanIuran}
                    disabled={isSubmitting}
                  />
                </div>

                {/* Catatan (opsional) */}
                <div className="space-y-2">
                  <Label htmlFor="catatan">Catatan (Opsional)</Label>
                  <Textarea
                    id="catatan"
                    rows={2}
                    placeholder="Tambahkan keterangan tambahan bila diperlukan"
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>

                <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleReset}
                    disabled={isSubmitting}
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Reset
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Menyimpan...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        Simpan Ketersediaan Iuran
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Riwayat Dokumen Ketersediaan Iuran */}
          <Card>
            <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Riwayat Ketersediaan Iuran</CardTitle>
                <CardDescription>
                  Daftar dokumen scan ketersediaan iuran yang telah diunggah.
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari NIK, nama, atau no. scan..."
                  value={listSearch}
                  onChange={(e) => setListSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingList ? (
                <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Memuat data...
                </div>
              ) : records.length === 0 ? (
                <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                  Belum ada data ketersediaan iuran.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>NIK</TableHead>
                        <TableHead>Nama Anggota</TableHead>
                        <TableHead>Cabang</TableHead>
                        <TableHead>Nomor Scan</TableHead>
                        <TableHead>Berkas Scan</TableHead>
                        <TableHead>Diinput Oleh</TableHead>
                        <TableHead>Waktu Upload</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {records.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-mono text-xs whitespace-nowrap">
                            {item.nik}
                          </TableCell>
                          <TableCell className="font-medium whitespace-nowrap">
                            {item.nama_anggota}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {item.nama_cabang || '-'}
                          </TableCell>
                          <TableCell className="font-mono text-xs whitespace-nowrap">
                            {item.nomor_scan_iuran}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <a
                              href={signedFileUrl(item.file_scan_iuran)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Lihat Scan
                            </a>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {item.created_by_name || '-'}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {formatDateTime(item.created_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </Container>

      <MemberSearchModal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onMemberSelect={(member) => {
          setSelectedAnggota(member);
          setSearchModalOpen(false);
        }}
      />

      <ToastNotification
        show={toast.show}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, show: false }))}
      />
    </Fragment>
  );
}

export default function KetersediaanIuranPage() {
  return (
    <ProtectedRoute permission={PERMISSIONS.MANAGE_KEANGGOTAAN}>
      <KetersediaanIuranContent />
    </ProtectedRoute>
  );
}
