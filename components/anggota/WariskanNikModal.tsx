import { useState } from 'react';
import { Users, Calendar, CheckCircle, Loader2, Search, X } from 'lucide-react';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Anggota } from '@/lib/supabase';
import { useCreateNikMaster, useCreateNikKepemilikan } from '@/lib/hooks/use-nik-inheritance-api';
import { useAnggotaList } from '@/lib/hooks/use-anggota-api';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface WariskanNikModalProps {
  open: boolean;
  onClose: () => void;
  anggota: Anggota | null;
}

export function WariskanNikModal({ open, onClose, anggota }: WariskanNikModalProps) {
  const [anggotaId, setAnggotaId] = useState('');
  const [selectedHeir, setSelectedHeir] = useState<Anggota | null>(null);
  const [heirSearch, setHeirSearch] = useState('');
  const [hubungan, setHubungan] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [errors, setErrors] = useState<{
    anggotaId?: string;
    hubungan?: string;
    tanggalMulai?: string;
  }>({});

  const today = new Date().toISOString().split('T')[0];

  const { data: heirCandidatesData, isLoading: heirSearchLoading } =
    useAnggotaList({
      search: heirSearch.trim(),
      page: 1,
      limit: 8,
    });
  const heirCandidates = (heirCandidatesData?.data || []).filter(
    (m) => m.id !== anggota?.id,
  );

  const createNikMasterMutation = useCreateNikMaster();
  const createKepemilikanMutation = useCreateNikKepemilikan();

  const validate = () => {
    const next: typeof errors = {};
    const trimmedName = anggotaId.trim();
    if (!trimmedName) {
      next.anggotaId = 'Nama ahli waris wajib diisi';
    } else if (trimmedName.length < 2) {
      next.anggotaId = 'Nama ahli waris minimal 2 karakter';
    }
    if (!hubungan) {
      next.hubungan = 'Hubungan wajib dipilih';
    }
    if (!tanggalMulai) {
      next.tanggalMulai = 'Tanggal mulai wajib diisi';
    } else if (tanggalMulai > today) {
      next.tanggalMulai = 'Tanggal mulai tidak boleh di masa depan';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (!anggota || !validate()) {
      toast.error('Data tidak lengkap', {
        description: 'Mohon periksa kembali isian yang ditandai merah',
      });
      return;
    }

    const trimmedName = anggotaId.trim();

    try {
      // Step 1: Create NIK Master
      toast.info('Memproses...', {
        description: 'Membuat NIK master',
      });

      const nikMasterResult = await createNikMasterMutation.mutateAsync({
        nik: anggota.nik,
        reuse_if_exists: true,
      });

      // Step 2: Create NIK Kepemilikan
      await createKepemilikanMutation.mutateAsync({
        nik_id: nikMasterResult.data.id,
        anggota_id: trimmedName,
        pewaris_anggota_id: anggota.id,
        ahli_waris_anggota_id: selectedHeir?.id || null,
        hubungan,
        status: 'aktif',
        tanggal_mulai: tanggalMulai,
        is_current: true,
      });

      toast.success('NIK berhasil diwariskan', {
        description: `NIK ${anggota.nik} telah diwariskan kepada ${trimmedName}`,
      });

      handleClose();
    } catch (error: any) {
      console.error('Error wariskan NIK:', error);
      toast.error('Gagal mewariskan NIK', {
        description: error.message || 'Terjadi kesalahan',
      });
    }
  };

  const handleClose = () => {
    setAnggotaId('');
    setSelectedHeir(null);
    setHeirSearch('');
    setHubungan('');
    setTanggalMulai(today);
    setErrors({});
    onClose();
  };

  const isLoading = createNikMasterMutation.isPending || createKepemilikanMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2">
            <Users className="h-6 w-6" />
            Wariskan NIK
          </DialogTitle>
          <DialogDescription>
            Wariskan NIK pensiunan kepada ahli waris. NIK akan tetap sama tidak berubah.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-6">
          {/* Info Pensiunan */}
          {anggota && (
            <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-3">
                Data Pensiunan
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground text-xs">NIK</span>
                  <p className="font-mono font-medium">{anggota.nik}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Nama Lengkap</span>
                  <p className="font-medium">{anggota.nama_anggota}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Cabang</span>
                  <p className="font-medium">{anggota.nama_cabang}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Status Anggota</span>
                  <p className="font-medium capitalize">{anggota.status_anggota}</p>
                </div>
              </div>
            </div>
          )}

          {/* Form Pewarisan */}
          <div className="space-y-4">
            <h4 className="text-sm font-semibold">Data Pewarisan</h4>

            {/* Ahli Waris - opsional tautkan ke data anggota, atau isi manual */}
            <div className="space-y-2">
              <Label>Pilih dari Data Anggota (Opsional)</Label>
              {selectedHeir ? (
                <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {selectedHeir.nama_anggota}
                    </p>
                    <p className="text-xs text-muted-foreground font-mono">
                      NIK: {selectedHeir.nik} • {selectedHeir.nama_cabang}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="success" appearance="ghost" className="text-xs">
                      Tertaut
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      mode="icon"
                      className="h-7 w-7"
                      onClick={() => setSelectedHeir(null)}
                      title="Lepas tautan anggota"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Cari nama atau NIK anggota ahli waris..."
                      value={heirSearch}
                      onChange={(e) => setHeirSearch(e.target.value)}
                      className="ps-9"
                    />
                  </div>
                  {heirSearch.trim().length > 0 && (
                    <div className="max-h-40 overflow-y-auto rounded-md border bg-background divide-y">
                      {heirSearchLoading ? (
                        <p className="px-3 py-2 text-xs text-muted-foreground">
                          Mencari anggota...
                        </p>
                      ) : heirCandidates.length === 0 ? (
                        <p className="px-3 py-2 text-xs text-muted-foreground">
                          Anggota tidak ditemukan — Anda tetap dapat mengisi nama
                          ahli waris secara manual di bawah.
                        </p>
                      ) : (
                        heirCandidates.map((candidate) => (
                          <button
                            key={candidate.id}
                            type="button"
                            onClick={() => {
                              setSelectedHeir(candidate);
                              setAnggotaId(candidate.nama_anggota);
                              setHeirSearch('');
                              if (errors.anggotaId) {
                                setErrors((p) => ({ ...p, anggotaId: undefined }));
                              }
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-muted/60 transition-colors"
                          >
                            <p className="text-sm font-medium">
                              {candidate.nama_anggota}
                            </p>
                            <p className="text-xs text-muted-foreground font-mono">
                              {candidate.nik} • {candidate.nama_cabang}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="ahli_waris">Nama Ahli Waris *</Label>
              <Input
                id="ahli_waris"
                type="text"
                maxLength={255}
                placeholder="Masukkan nama ahli waris"
                value={anggotaId}
                onChange={(e) => {
                  setAnggotaId(e.target.value);
                  if (errors.anggotaId) setErrors((p) => ({ ...p, anggotaId: undefined }));
                }}
                aria-invalid={Boolean(errors.anggotaId)}
              />
              {errors.anggotaId ? (
                <p className="text-xs text-destructive" role="alert">
                  {errors.anggotaId}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Otomatis terisi bila memilih data anggota di atas, atau isi manual
                  bila ahli waris belum terdaftar.
                </p>
              )}
            </div>

            {/* Hubungan */}
            <div className="space-y-2">
              <Label htmlFor="hubungan">Hubungan *</Label>
              <Select
                value={hubungan}
                onValueChange={(value) => {
                  setHubungan(value);
                  if (errors.hubungan) setErrors((p) => ({ ...p, hubungan: undefined }));
                }}
              >
                <SelectTrigger id="hubungan" aria-invalid={Boolean(errors.hubungan)}>
                  <SelectValue placeholder="Pilih hubungan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="istri">Istri</SelectItem>
                  <SelectItem value="suami">Suami</SelectItem>
                  <SelectItem value="anak_1">Anak 1</SelectItem>
                  <SelectItem value="anak_2">Anak 2</SelectItem>
                  <SelectItem value="anak_3">Anak 3</SelectItem>
                </SelectContent>
              </Select>
              {errors.hubungan && (
                <p className="text-xs text-destructive" role="alert">
                  {errors.hubungan}
                </p>
              )}
            </div>

            {/* Tanggal Mulai */}
            <div className="space-y-2">
              <Label htmlFor="tanggal_mulai">Tanggal Mulai Mewarisi *</Label>
              <Input
                id="tanggal_mulai"
                type="date"
                value={tanggalMulai}
                onChange={(e) => {
                  setTanggalMulai(e.target.value);
                  if (errors.tanggalMulai) {
                    setErrors((p) => ({ ...p, tanggalMulai: undefined }));
                  }
                }}
                max={today}
                aria-invalid={Boolean(errors.tanggalMulai)}
              />
              {errors.tanggalMulai ? (
                <p className="text-xs text-destructive" role="alert">
                  {errors.tanggalMulai}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Tanggal ketika ahli waris mulai mewarisi NIK
                </p>
              )}
            </div>
          </div>

          {/* Info */}
          <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-100 mb-2">
              Informasi Penting
            </h4>
            <ul className="text-xs text-amber-800 dark:text-amber-200 space-y-1 list-disc list-inside">
              <li>NIK yang diwariskan tetap sama, tidak berubah</li>
              <li>Ahli waris akan memiliki kepemilikan NIK ini</li>
              <li>Status kepemilikan akan tercatat di sistem</li>
              <li>Pastikan data ahli waris sudah benar</li>
            </ul>
          </div>
        </DialogBody>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={isLoading}>
              Batal
            </Button>
          </DialogClose>
          <Button
            onClick={handleSubmit}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                <CheckCircle className="h-4 w-4 mr-2" />
                Wariskan NIK
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
