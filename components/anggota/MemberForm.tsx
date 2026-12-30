import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building,
  Check,
  ChevronsUpDown,
  FileText,
  MapPin,
  Search,
  User,
  X,
} from 'lucide-react';
import { useMutasiCabangOptions } from '@/lib/hooks/use-mutasi-cabang-api';
import { Anggota, CreateAnggotaInput } from '@/lib/supabase';
import {
  getTodayIsoLocal,
  type MemberFormErrors,
  sanitizeDigits,
  sanitizeMemberPayload,
  sanitizePhone,
  validateMemberForm,
} from '@/lib/utils/member-form-validation';
import { useWilayah } from '@/hooks/use-wilayah';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { DialogBody } from '@/components/ui/dialog';
import { FileUpload } from '@/components/ui/FileUpload';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MemberSearchModal } from './MemberSearchModal';

interface MemberFormProps {
  onSubmit: (data: CreateAnggotaInput) => Promise<void>;
  member?: Anggota | null;
  mode: 'create' | 'edit';
  isPending?: boolean;
  /**
   * Perubahan nilai pada prop ini akan me-reset isi form ke kondisi awal.
   * Dipakai oleh modal (nilai `open`) dan halaman pendaftaran (counter reset)
   * agar perilaku reset tetap sama tanpa menduplikasi logika form.
   */
  resetKey?: unknown;
  /** Slot tombol aksi (submit/batal). Wajib berisi tombol `type="submit"`. */
  footer?: React.ReactNode;
  className?: string;
}

const defaultFormData: CreateAnggotaInput = {
  nik: '',
  nama_anggota: '',
  kategori_anggota: 'biasa',
  status_anggota: 'pegawai',
  status_mps: 'non_mps',
  status_iuran: 'iuran',
  nama_cabang: '',
  kode_cabang: '',
  posisi_kepengurusan: 'anggota',
  status_kepesertaan: '',
  cabang_kelas: '',
  cabang_area_regional: '',
  cabang_area_witel: '',
  pasutri: '',
  status_perkawinan: 'kawin',
  sk_pensiun: 'ada',
  nomor_sk_pensiun: '',
  alamat: '',
  rt: '',
  rw: '',
  kelurahan: '',
  kecamatan: '',
  kota: '',
  provinsi: '',
  kode_pos: '',
  nomor_handphone: '',
  nomor_telepon: '',
  email: '',
  sosial_media: '',
  e_ktp: '',
  kartu_keluarga: '',
  npwp: '',
  tempat_lahir: '',
  tanggal_lahir: '',
  jenis_kelamin: 'laki_laki',
  agama: 'islam',
  golongan_darah: 'A',
  besaran_iuran: 0,
  form_kesediaan_iuran: false,
  nama_bank: '',
  norek_bank: '',
  kategori_bantuan: '',
  tanggal_terima_bantuan: '',
  gambar_kondisi_tempat_tinggal: '',
  alasan_mutasi: '',
  tanggal_mutasi: '',
  cabang_pengajuan_mutasi: '',
  pusat_pengesahan_mutasi: '',
  status_bpjs: false,
  bpjs_kelas: '',
  bpjs_insentif: false,
  kategori_datul: '',
  media_datul: '',
};

export function MemberForm({
  onSubmit,
  member,
  mode,
  isPending = false,
  resetKey,
  footer,
  className,
}: MemberFormProps) {
  const [formData, setFormData] = useState<CreateAnggotaInput>(defaultFormData);
  const [errors, setErrors] = useState<MemberFormErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const today = getTodayIsoLocal();

  // Wilayah hook untuk cascading dropdowns dari Supabase
  const {
    provinces,
    regencies,
    districts,
    villages,
    loadingProvinces,
    loadingRegencies,
    loadingDistricts,
    loadingVillages,
    fetchRegencies,
    fetchDistricts,
    fetchVillages,
  } = useWilayah();

  // State untuk menyimpan ID wilayah yang dipilih
  const [selectedProvinceId, setSelectedProvinceId] = useState<string>('');
  const [selectedRegencyId, setSelectedRegencyId] = useState<string>('');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('');
  const [selectedVillageId, setSelectedVillageId] = useState<string>('');

  // Reset form when modal opens/closes or member data changes
  useEffect(() => {
    if (mode === 'edit' && member) {
      setFormData({
        nik: member.nik,
        nama_anggota: member.nama_anggota,
        kategori_anggota: member.kategori_anggota,
        status_anggota: member.status_anggota,
        status_mps: member.status_mps,
        status_iuran: member.status_iuran,
        nama_cabang: member.nama_cabang,
        kode_cabang: member.kode_cabang || '',
        posisi_kepengurusan: member.posisi_kepengurusan,
        status_kepesertaan: member.status_kepesertaan || '',
        cabang_kelas: member.cabang_kelas || '',
        cabang_area_regional: member.cabang_area_regional || '',
        cabang_area_witel: member.cabang_area_witel || '',
        pasutri: member.pasutri || '',
        status_perkawinan: member.status_perkawinan || 'kawin',
        sk_pensiun: member.sk_pensiun || 'ada',
        nomor_sk_pensiun: member.nomor_sk_pensiun || '',
        alamat: member.alamat || '',
        rt: member.rt || '',
        rw: member.rw || '',
        kelurahan: member.kelurahan || '',
        kecamatan: member.kecamatan || '',
        provinsi: member.provinsi || '',
        kota: member.kota || '',
        kode_pos: member.kode_pos || '',
        nomor_handphone: member.nomor_handphone || '',
        nomor_telepon: member.nomor_telepon || '',
        email: member.email || '',
        sosial_media: member.sosial_media || '',
        e_ktp: member.e_ktp || '',
        kartu_keluarga: member.kartu_keluarga || '',
        npwp: member.npwp || '',
        tempat_lahir: member.tempat_lahir || '',
        tanggal_lahir: member.tanggal_lahir || '',
        jenis_kelamin: member.jenis_kelamin || 'laki_laki',
        agama: member.agama || 'islam',
        golongan_darah: member.golongan_darah || 'A',
        besaran_iuran: member.besaran_iuran || 0,
        form_kesediaan_iuran: member.form_kesediaan_iuran || false,
        nama_bank: member.nama_bank || '',
        norek_bank: member.norek_bank || '',
        kategori_bantuan: member.kategori_bantuan || '',
        tanggal_terima_bantuan: member.tanggal_terima_bantuan || '',
        gambar_kondisi_tempat_tinggal:
          member.gambar_kondisi_tempat_tinggal || '',
        alasan_mutasi: member.alasan_mutasi || '',
        tanggal_mutasi: member.tanggal_mutasi || '',
        cabang_pengajuan_mutasi: member.cabang_pengajuan_mutasi || '',
        pusat_pengesahan_mutasi: member.pusat_pengesahan_mutasi || '',
        status_bpjs: member.status_bpjs || false,
        bpjs_kelas: member.bpjs_kelas || '',
        bpjs_insentif: member.bpjs_insentif || false,
        kategori_datul: member.kategori_datul || '',
        media_datul: member.media_datul || '',
      });
    } else {
      setFormData(defaultFormData);
    }

    // Reset wilayah IDs & validation errors saat form berubah
    setSelectedProvinceId('');
    setSelectedRegencyId('');
    setSelectedDistrictId('');
    setSelectedVillageId('');
    setSelectedPasutriName('');
    setErrors({});
  }, [member, mode, resetKey]);

  const { data: cabangOptions, isLoading: cabangLoading } = useMutasiCabangOptions();
  const [cabangPickerOpen, setCabangPickerOpen] = useState(false);
  const [cabangSearch, setCabangSearch] = useState('');
  const [pasutriSearchOpen, setPasutriSearchOpen] = useState(false);
  const [selectedPasutriName, setSelectedPasutriName] = useState('');

  const filteredCabangOptions = useMemo(() => {
    const keyword = cabangSearch.trim().toLowerCase();
    return (cabangOptions || []).filter((opt) => {
      if (!keyword) return true;
      return (
        opt.nama_cabang.toLowerCase().includes(keyword) ||
        (opt.kode_cabang || '').toLowerCase().includes(keyword)
      );
    });
  }, [cabangOptions, cabangSearch]);

  const STATUS_KEPESERTAAN_OPTIONS = [
    { value: 'aktif', label: 'Aktif' },
    { value: 'non_aktif', label: 'Non-Aktif' },
    { value: 'pensiun', label: 'Pensiun' },
    { value: 'meninggal', label: 'Meninggal' },
    { value: 'berhenti', label: 'Berhenti' },
  ];

  const clearFieldError = (field: keyof CreateAnggotaInput) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const updateField = <K extends keyof CreateAnggotaInput>(
    field: K,
    value: CreateAnggotaInput[K],
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    clearFieldError(field);
  };

  const validateSingleField = (field: keyof CreateAnggotaInput) => {
    const fieldErrors = validateMemberForm(formData, today);
    setErrors((prev) => {
      const next = { ...prev };
      if (fieldErrors[field]) {
        next[field] = fieldErrors[field];
      } else {
        delete next[field];
      }
      return next;
    });
  };

  const renderFieldError = (field: keyof CreateAnggotaInput) => {
    const message = errors[field];
    if (!message) return null;
    return (
      <p className="text-xs text-destructive" role="alert">
        {message}
      </p>
    );
  };

  const errorCount = Object.keys(errors).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validationErrors = validateMemberForm(formData, today);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      const firstInvalidField = Object.keys(validationErrors)[0];
      requestAnimationFrame(() => {
        const el = formRef.current?.querySelector(
          `[data-field="${firstInvalidField}"]`,
        ) as HTMLElement | null;
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const focusable = el.querySelector(
            'input, select, textarea, button',
          ) as HTMLElement | null;
          focusable?.focus();
        }
      });
      return;
    }

    setErrors({});
    await onSubmit(sanitizeMemberPayload(formData));
  };

  return (
    <>
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className={className}
      noValidate
    >
      <DialogBody className="space-y-6">
        {errorCount > 0 && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Terdapat <strong>{errorCount}</strong> kolom yang belum valid.
              Mohon periksa kembali isian yang ditandai merah.
            </span>
          </div>
        )}

        {/* Status & Kategori */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2" data-field="kategori_anggota">
            <label className="text-sm font-medium">Kategori Anggota *</label>
            <Select
              value={formData.kategori_anggota}
              onValueChange={(value: any) => {
                setFormData((prev) => ({
                  ...prev,
                  kategori_anggota: value,
                  // Sinkronkan status_mps bila memilih opsi MPS / Bukan Anggota.
                  ...(value === 'mps' || value === 'non_mps'
                    ? { status_mps: value }
                    : {}),
                }));
                clearFieldError('kategori_anggota');
              }}
              required
            >
              <SelectTrigger aria-invalid={Boolean(errors.kategori_anggota)}>
                <SelectValue placeholder="Pilih kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="biasa">Biasa</SelectItem>
                <SelectItem value="luar_biasa">Luar Biasa</SelectItem>
                <SelectItem value="kehormatan">Kehormatan</SelectItem>
                <SelectItem value="mps">MPS</SelectItem>
                <SelectItem value="non_mps">Bukan Anggota</SelectItem>
              </SelectContent>
            </Select>
            {renderFieldError('kategori_anggota')}
          </div>
          <div className="space-y-2" data-field="status_anggota">
            <label className="text-sm font-medium">Status Anggota *</label>
            <Select
              value={formData.status_anggota}
              onValueChange={(value: any) =>
                updateField('status_anggota', value)
              }
              required
            >
              <SelectTrigger aria-invalid={Boolean(errors.status_anggota)}>
                <SelectValue placeholder="Pilih status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pegawai">Pegawai</SelectItem>
                <SelectItem value="istri">Istri</SelectItem>
                <SelectItem value="suami">Suami</SelectItem>
                <SelectItem value="anak">Anak</SelectItem>
                <SelectItem value="meninggal">Meninggal</SelectItem>
              </SelectContent>
            </Select>
            {renderFieldError('status_anggota')}
          </div>
        </div>

        {/* Informasi Pribadi */}
        <div>
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <User className="h-5 w-5" />
            Informasi Pribadi
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2" data-field="nik">
              <label className="text-sm font-medium">NIK *</label>
              <Input
                placeholder="Contoh: 3201123456789012"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={16}
                value={formData.nik}
                onChange={(e) =>
                  updateField('nik', sanitizeDigits(e.target.value, 16))
                }
                onBlur={() => validateSingleField('nik')}
                aria-invalid={Boolean(errors.nik)}
                required
              />
              {renderFieldError('nik')}
            </div>
            <div className="md:col-span-2 space-y-2" data-field="nama_anggota">
              <label className="text-sm font-medium">Nama Lengkap *</label>
              <Input
                placeholder="Nama lengkap anggota"
                maxLength={255}
                value={formData.nama_anggota}
                onChange={(e) => updateField('nama_anggota', e.target.value)}
                onBlur={() => validateSingleField('nama_anggota')}
                aria-invalid={Boolean(errors.nama_anggota)}
                required
              />
              {renderFieldError('nama_anggota')}
            </div>
            <div className="space-y-2" data-field="tempat_lahir">
              <label className="text-sm font-medium">Tempat Lahir</label>
              <Input
                placeholder="Kota kelahiran"
                maxLength={100}
                value={formData.tempat_lahir}
                onChange={(e) => updateField('tempat_lahir', e.target.value)}
                onBlur={() => validateSingleField('tempat_lahir')}
                aria-invalid={Boolean(errors.tempat_lahir)}
              />
              {renderFieldError('tempat_lahir')}
            </div>
            <div className="space-y-2" data-field="tanggal_lahir">
              <label className="text-sm font-medium">Tanggal Lahir</label>
              <Input
                type="date"
                max={today}
                value={formData.tanggal_lahir}
                onChange={(e) => updateField('tanggal_lahir', e.target.value)}
                onBlur={() => validateSingleField('tanggal_lahir')}
                aria-invalid={Boolean(errors.tanggal_lahir)}
              />
              {renderFieldError('tanggal_lahir')}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Jenis Kelamin</label>
              <Select
                value={formData.jenis_kelamin}
                onValueChange={(value: any) =>
                  setFormData({ ...formData, jenis_kelamin: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih jenis kelamin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="laki_laki">Laki-laki</SelectItem>
                  <SelectItem value="perempuan">Perempuan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Agama</label>
              <Select
                value={formData.agama}
                onValueChange={(value: any) =>
                  setFormData({ ...formData, agama: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih agama" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="islam">Islam</SelectItem>
                  <SelectItem value="kristen">Kristen</SelectItem>
                  <SelectItem value="katolik">Katolik</SelectItem>
                  <SelectItem value="hindu">Hindu</SelectItem>
                  <SelectItem value="buddha">Buddha</SelectItem>
                  <SelectItem value="konghucu">Konghucu</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Golongan Darah</label>
              <Select
                value={formData.golongan_darah}
                onValueChange={(value: any) =>
                  setFormData({ ...formData, golongan_darah: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih golongan darah" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A">A</SelectItem>
                  <SelectItem value="B">B</SelectItem>
                  <SelectItem value="AB">AB</SelectItem>
                  <SelectItem value="O">O</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Status Perkawinan</label>
              <Select
                value={formData.status_perkawinan}
                onValueChange={(value: any) =>
                  setFormData({ ...formData, status_perkawinan: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="belum_kawin">Belum Kawin</SelectItem>
                  <SelectItem value="kawin">Kawin</SelectItem>
                  <SelectItem value="cerai_hidup">Cerai Hidup</SelectItem>
                  <SelectItem value="cerai_mati">Cerai Mati</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Informasi Organisasi */}
        <div>
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Building className="h-5 w-5" />
            Informasi Organisasi
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2" data-field="nama_cabang">
              <label className="text-sm font-medium">Nama Cabang *</label>
              <Popover open={cabangPickerOpen} onOpenChange={setCabangPickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={cabangPickerOpen}
                    aria-invalid={Boolean(errors.nama_cabang)}
                    className="w-full justify-between font-normal"
                  >
                    {formData.nama_cabang ? (
                      <span className="truncate">
                        {formData.nama_cabang}
                        {formData.kode_cabang ? ` (${formData.kode_cabang})` : ''}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        {cabangLoading
                          ? 'Memuat cabang...'
                          : 'Pilih nama cabang'}
                      </span>
                    )}
                    <ChevronsUpDown className="ms-auto h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-(--radix-popper-anchor-width) p-0"
                  align="start"
                >
                  <Command shouldFilter={false}>
                    <CommandInput
                      placeholder="Ketik nama atau kode cabang..."
                      value={cabangSearch}
                      onValueChange={setCabangSearch}
                    />
                    <CommandList>
                      {cabangLoading ? (
                        <div className="p-4 text-sm text-muted-foreground">
                          Memuat daftar cabang...
                        </div>
                      ) : filteredCabangOptions.length === 0 ? (
                        <CommandEmpty>Cabang tidak ditemukan.</CommandEmpty>
                      ) : (
                        <CommandGroup>
                          {filteredCabangOptions.map((opt) => {
                            const key = opt.kode_cabang ?? opt.nama_cabang;
                            const isSelected =
                              formData.nama_cabang === opt.nama_cabang;
                            return (
                              <CommandItem
                                key={key}
                                value={key}
                                onSelect={() => {
                                  setFormData((prev) => ({
                                    ...prev,
                                    nama_cabang: opt.nama_cabang,
                                    kode_cabang: opt.kode_cabang ?? '',
                                  }));
                                  clearFieldError('nama_cabang');
                                  clearFieldError('kode_cabang');
                                  setCabangSearch('');
                                  setCabangPickerOpen(false);
                                }}
                              >
                                <span className="flex w-full items-center gap-2">
                                  <span className="truncate text-sm">
                                    {opt.nama_cabang}
                                  </span>
                                  {opt.kode_cabang && (
                                    <span className="ms-auto font-mono text-xs text-muted-foreground">
                                      {opt.kode_cabang}
                                    </span>
                                  )}
                                  {isSelected && (
                                    <Check className="h-4 w-4 shrink-0" />
                                  )}
                                </span>
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      )}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              {renderFieldError('nama_cabang')}
            </div>
            <div className="space-y-2" data-field="posisi_kepengurusan">
              <label className="text-sm font-medium">
                Posisi Kepengurusan *
              </label>
              <Select
                value={formData.posisi_kepengurusan}
                onValueChange={(value: any) =>
                  updateField('posisi_kepengurusan', value)
                }
              >
                <SelectTrigger
                  aria-invalid={Boolean(errors.posisi_kepengurusan)}
                >
                  <SelectValue placeholder="Pilih posisi Kepengurusan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="anggota">Anggota</SelectItem>
                  <SelectItem value="pengurus">Pengurus</SelectItem>
                </SelectContent>
              </Select>
              {renderFieldError('posisi_kepengurusan')}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">SK Pensiun</label>
              <Select
                value={formData.sk_pensiun}
                onValueChange={(value: any) => updateField('sk_pensiun', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih SK" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ada">Ada</SelectItem>
                  <SelectItem value="tidak_ada">Tidak Ada</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2" data-field="nomor_sk_pensiun">
              <label className="text-sm font-medium">Nomor SK Pensiun</label>
              <Input
                placeholder="Nomor SK pensiun"
                maxLength={120}
                value={formData.nomor_sk_pensiun}
                onChange={(e) =>
                  updateField('nomor_sk_pensiun', e.target.value)
                }
                onBlur={() => validateSingleField('nomor_sk_pensiun')}
                aria-invalid={Boolean(errors.nomor_sk_pensiun)}
              />
              {renderFieldError('nomor_sk_pensiun')}
            </div>
            <div className="space-y-2" data-field="status_kepesertaan">
              <label className="text-sm font-medium">Status Kepesertaan</label>
              <Select
                value={formData.status_kepesertaan || undefined}
                onValueChange={(value) => updateField('status_kepesertaan', value)}
              >
                <SelectTrigger aria-invalid={Boolean(errors.status_kepesertaan)}>
                  <SelectValue placeholder="Pilih status kepesertaan" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_KEPESERTAAN_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                  {formData.status_kepesertaan &&
                    !STATUS_KEPESERTAAN_OPTIONS.some(
                      (o) => o.value === formData.status_kepesertaan,
                    ) && (
                      <SelectItem value={formData.status_kepesertaan}>
                        {formData.status_kepesertaan}
                      </SelectItem>
                    )}
                </SelectContent>
              </Select>
              {renderFieldError('status_kepesertaan')}
            </div>
            <div className="space-y-2" data-field="pasutri">
              <label className="text-sm font-medium">Pasutri</label>
              <div className="flex gap-2">
                <Input
                  placeholder="NIK pasangan / ketik manual"
                  maxLength={100}
                  value={formData.pasutri}
                  onChange={(e) => {
                    updateField('pasutri', e.target.value);
                    setSelectedPasutriName('');
                  }}
                  onBlur={() => validateSingleField('pasutri')}
                  aria-invalid={Boolean(errors.pasutri)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  title="Cari NIK pasangan dari daftar anggota"
                  onClick={() => setPasutriSearchOpen(true)}
                >
                  <Search className="h-4 w-4" />
                </Button>
                {formData.pasutri && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    title="Kosongkan pasutri"
                    onClick={() => {
                      updateField('pasutri', '');
                      setSelectedPasutriName('');
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {selectedPasutriName && (
                <p className="text-xs text-muted-foreground">
                  Anggota terpilih: <strong>{selectedPasutriName}</strong>
                </p>
              )}
              {renderFieldError('pasutri')}
            </div>
            <div className="space-y-2" data-field="cabang_kelas">
              <label className="text-sm font-medium">Cabang Kelas</label>
              <Input
                placeholder="Kelas cabang"
                maxLength={100}
                value={formData.cabang_kelas}
                onChange={(e) => updateField('cabang_kelas', e.target.value)}
                onBlur={() => validateSingleField('cabang_kelas')}
                aria-invalid={Boolean(errors.cabang_kelas)}
              />
              {renderFieldError('cabang_kelas')}
            </div>
            <div className="space-y-2" data-field="cabang_area_regional">
              <label className="text-sm font-medium">Area Regional</label>
              <Input
                placeholder="Area regional"
                maxLength={100}
                value={formData.cabang_area_regional}
                onChange={(e) =>
                  updateField('cabang_area_regional', e.target.value)
                }
                onBlur={() => validateSingleField('cabang_area_regional')}
                aria-invalid={Boolean(errors.cabang_area_regional)}
              />
              {renderFieldError('cabang_area_regional')}
            </div>
            <div className="space-y-2" data-field="cabang_area_witel">
              <label className="text-sm font-medium">Area Witel</label>
              <Input
                placeholder="Area witel"
                maxLength={100}
                value={formData.cabang_area_witel}
                onChange={(e) =>
                  updateField('cabang_area_witel', e.target.value)
                }
                onBlur={() => validateSingleField('cabang_area_witel')}
                aria-invalid={Boolean(errors.cabang_area_witel)}
              />
              {renderFieldError('cabang_area_witel')}
            </div>
          </div>
        </div>

        {/* Dokumen */}
        <div>
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Dokumen
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2" data-field="e_ktp">
              <label className="text-sm font-medium">E-KTP</label>
              <Input
                placeholder="16 digit nomor E-KTP"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={16}
                value={formData.e_ktp}
                onChange={(e) =>
                  updateField('e_ktp', sanitizeDigits(e.target.value, 16))
                }
                onBlur={() => validateSingleField('e_ktp')}
                aria-invalid={Boolean(errors.e_ktp)}
              />
              {renderFieldError('e_ktp')}
            </div>
            <div className="space-y-2" data-field="kartu_keluarga">
              <label className="text-sm font-medium">Kartu Keluarga</label>
              <Input
                placeholder="16 digit nomor KK"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={16}
                value={formData.kartu_keluarga}
                onChange={(e) =>
                  updateField(
                    'kartu_keluarga',
                    sanitizeDigits(e.target.value, 16),
                  )
                }
                onBlur={() => validateSingleField('kartu_keluarga')}
                aria-invalid={Boolean(errors.kartu_keluarga)}
              />
              {renderFieldError('kartu_keluarga')}
            </div>
            <div className="space-y-2" data-field="npwp">
              <label className="text-sm font-medium">NPWP</label>
              <Input
                placeholder="15 digit nomor NPWP"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={15}
                value={formData.npwp}
                onChange={(e) =>
                  updateField('npwp', sanitizeDigits(e.target.value, 15))
                }
                onBlur={() => validateSingleField('npwp')}
                aria-invalid={Boolean(errors.npwp)}
              />
              {renderFieldError('npwp')}
            </div>
          </div>
        </div>

        {/* Kontak & Alamat */}
        <div>
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Kontak & Alamat
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2" data-field="nomor_handphone">
              <label className="text-sm font-medium">Nomor Handphone</label>
              <Input
                placeholder="08xxxxxxxxxx"
                inputMode="tel"
                maxLength={15}
                value={formData.nomor_handphone}
                onChange={(e) =>
                  updateField(
                    'nomor_handphone',
                    sanitizePhone(e.target.value, 15),
                  )
                }
                onBlur={() => validateSingleField('nomor_handphone')}
                aria-invalid={Boolean(errors.nomor_handphone)}
              />
              {renderFieldError('nomor_handphone')}
            </div>
            <div className="space-y-2" data-field="nomor_telepon">
              <label className="text-sm font-medium">Nomor Telepon</label>
              <Input
                placeholder="021xxxxxxxx"
                inputMode="tel"
                pattern="[0-9]*"
                maxLength={13}
                value={formData.nomor_telepon}
                onChange={(e) =>
                  updateField(
                    'nomor_telepon',
                    sanitizeDigits(e.target.value, 13),
                  )
                }
                onBlur={() => validateSingleField('nomor_telepon')}
                aria-invalid={Boolean(errors.nomor_telepon)}
              />
              {renderFieldError('nomor_telepon')}
            </div>
            <div className="space-y-2" data-field="email">
              <label className="text-sm font-medium">Email</label>
              <Input
                type="email"
                placeholder="email@contoh.com"
                value={formData.email}
                onChange={(e) => updateField('email', e.target.value)}
                onBlur={() => validateSingleField('email')}
                aria-invalid={Boolean(errors.email)}
              />
              {renderFieldError('email')}
            </div>
            <div className="space-y-2" data-field="sosial_media">
              <label className="text-sm font-medium">Sosial Media</label>
              <Input
                placeholder="Username sosial media"
                maxLength={100}
                value={formData.sosial_media}
                onChange={(e) => updateField('sosial_media', e.target.value)}
                onBlur={() => validateSingleField('sosial_media')}
                aria-invalid={Boolean(errors.sosial_media)}
              />
              {renderFieldError('sosial_media')}
            </div>
            <div className="space-y-2" data-field="kategori_datul">
              <label className="text-sm font-medium">Kategori Datul</label>
              <Input
                placeholder="Kategori datul"
                maxLength={50}
                value={formData.kategori_datul}
                onChange={(e) => updateField('kategori_datul', e.target.value)}
                onBlur={() => validateSingleField('kategori_datul')}
                aria-invalid={Boolean(errors.kategori_datul)}
              />
              {renderFieldError('kategori_datul')}
            </div>
            <div className="space-y-2" data-field="media_datul">
              <label className="text-sm font-medium">Media Datul</label>
              <Input
                placeholder="Media datul"
                maxLength={50}
                value={formData.media_datul}
                onChange={(e) => updateField('media_datul', e.target.value)}
                onBlur={() => validateSingleField('media_datul')}
                aria-invalid={Boolean(errors.media_datul)}
              />
              {renderFieldError('media_datul')}
            </div>
            <div className="space-y-2 md:col-span-2" data-field="alamat">
              <label className="text-sm font-medium">Alamat *</label>
              <Input
                placeholder="Nama jalan"
                maxLength={500}
                value={formData.alamat}
                onChange={(e) => updateField('alamat', e.target.value)}
                onBlur={() => validateSingleField('alamat')}
                aria-invalid={Boolean(errors.alamat)}
                required
              />
              {renderFieldError('alamat')}
            </div>
            <div className="space-y-2" data-field="rt">
              <label className="text-sm font-medium">RT</label>
              <Input
                placeholder="001"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={3}
                value={formData.rt}
                onChange={(e) =>
                  updateField('rt', sanitizeDigits(e.target.value, 3))
                }
                onBlur={() => validateSingleField('rt')}
                aria-invalid={Boolean(errors.rt)}
              />
              {renderFieldError('rt')}
            </div>
            <div className="space-y-2" data-field="rw">
              <label className="text-sm font-medium">RW</label>
              <Input
                placeholder="001"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={3}
                value={formData.rw}
                onChange={(e) =>
                  updateField('rw', sanitizeDigits(e.target.value, 3))
                }
                onBlur={() => validateSingleField('rw')}
                aria-invalid={Boolean(errors.rw)}
              />
              {renderFieldError('rw')}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Provinsi</label>
              <Select
                value={selectedProvinceId}
                onValueChange={(value) => {
                  setSelectedProvinceId(value);
                  const province = provinces.find((p) => p.id === value);
                  setFormData({ ...formData, provinsi: province?.name || '' });
                  // Reset child selections
                  setSelectedRegencyId('');
                  setSelectedDistrictId('');
                  setSelectedVillageId('');
                  setFormData((prev) => ({
                    ...prev,
                    kota: '',
                    kecamatan: '',
                    kelurahan: '',
                  }));
                  fetchRegencies(value);
                }}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      loadingProvinces ? 'Loading...' : 'Pilih provinsi'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {provinces.map((province) => (
                    <SelectItem key={province.id} value={province.id}>
                      {province.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Kota/Kabupaten</label>
              <Select
                value={selectedRegencyId}
                onValueChange={(value) => {
                  setSelectedRegencyId(value);
                  const regency = regencies.find((r) => r.id === value);
                  setFormData({ ...formData, kota: regency?.name || '' });
                  // Reset child selections
                  setSelectedDistrictId('');
                  setSelectedVillageId('');
                  setFormData((prev) => ({
                    ...prev,
                    kecamatan: '',
                    kelurahan: '',
                  }));
                  fetchDistricts(value);
                }}
                disabled={!selectedProvinceId}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      loadingRegencies ? 'Loading...' : 'Pilih kota/kabupaten'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {regencies.map((regency) => (
                    <SelectItem key={regency.id} value={regency.id}>
                      {regency.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Kecamatan</label>
              <Select
                value={selectedDistrictId}
                onValueChange={(value) => {
                  setSelectedDistrictId(value);
                  const district = districts.find((d) => d.id === value);
                  setFormData({ ...formData, kecamatan: district?.name || '' });
                  // Reset child selections
                  setSelectedVillageId('');
                  setFormData((prev) => ({ ...prev, kelurahan: '' }));
                  fetchVillages(value);
                }}
                disabled={!selectedRegencyId}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      loadingDistricts ? 'Loading...' : 'Pilih kecamatan'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {districts.map((district) => (
                    <SelectItem key={district.id} value={district.id}>
                      {district.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Kelurahan/Desa</label>
              <Select
                value={selectedVillageId}
                onValueChange={(value) => {
                  setSelectedVillageId(value);
                  const village = villages.find((v) => v.id === value);
                  setFormData({ ...formData, kelurahan: village?.name || '' });
                }}
                disabled={!selectedDistrictId}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      loadingVillages ? 'Loading...' : 'Pilih kelurahan/desa'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {villages.map((village) => (
                    <SelectItem key={village.id} value={village.id}>
                      {village.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2" data-field="kode_pos">
              <label className="text-sm font-medium">Kode Pos</label>
              <Input
                placeholder="12345"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={5}
                value={formData.kode_pos}
                onChange={(e) =>
                  updateField('kode_pos', sanitizeDigits(e.target.value, 5))
                }
                onBlur={() => validateSingleField('kode_pos')}
                aria-invalid={Boolean(errors.kode_pos)}
              />
              {renderFieldError('kode_pos')}
            </div>
          </div>
        </div>

        {/* Data Keuangan */}
        <div>
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Data Keuangan
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2" data-field="besaran_iuran">
              <label className="text-sm font-medium">Besaran Iuran</label>
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                placeholder="0"
                value={formData.besaran_iuran}
                onChange={(e) => {
                  const val =
                    e.target.value === '' ? 0 : parseFloat(e.target.value);
                  updateField('besaran_iuran', Number.isNaN(val) ? 0 : val);
                }}
                onBlur={() => validateSingleField('besaran_iuran')}
                aria-invalid={Boolean(errors.besaran_iuran)}
              />
              {renderFieldError('besaran_iuran')}
            </div>
            <div className="space-y-2" data-field="nama_bank">
              <label className="text-sm font-medium">Nama Bank</label>
              <Input
                placeholder="Nama bank"
                maxLength={100}
                value={formData.nama_bank}
                onChange={(e) => updateField('nama_bank', e.target.value)}
                onBlur={() => validateSingleField('nama_bank')}
                aria-invalid={Boolean(errors.nama_bank)}
              />
              {renderFieldError('nama_bank')}
            </div>
            <div className="space-y-2" data-field="norek_bank">
              <label className="text-sm font-medium">Nomor Rekening</label>
              <Input
                placeholder="8–16 digit angka"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={16}
                value={formData.norek_bank}
                onChange={(e) =>
                  updateField('norek_bank', sanitizeDigits(e.target.value, 16))
                }
                onBlur={() => validateSingleField('norek_bank')}
                aria-invalid={Boolean(errors.norek_bank)}
              />
              {renderFieldError('norek_bank')}
            </div>
          </div>
        </div>

        {/* Data BPJS */}
        <div>
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Data BPJS
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Status BPJS</label>
              <Select
                value={formData.status_bpjs ? 'true' : 'false'}
                onValueChange={(value) =>
                  updateField('status_bpjs', value === 'true')
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Aktif</SelectItem>
                  <SelectItem value="false">Tidak Aktif</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2" data-field="bpjs_kelas">
              <label className="text-sm font-medium">Kelas BPJS</label>
              <Input
                placeholder="Kelas BPJS"
                maxLength={10}
                value={formData.bpjs_kelas}
                onChange={(e) => updateField('bpjs_kelas', e.target.value)}
                onBlur={() => validateSingleField('bpjs_kelas')}
                aria-invalid={Boolean(errors.bpjs_kelas)}
              />
              {renderFieldError('bpjs_kelas')}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Insentif BPJS</label>
              <Select
                value={formData.bpjs_insentif ? 'true' : 'false'}
                onValueChange={(value) =>
                  updateField('bpjs_insentif', value === 'true')
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Ya</SelectItem>
                  <SelectItem value="false">Tidak</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Bantuan Sosial */}
        <div>
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Bantuan Sosial
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2" data-field="kategori_bantuan">
              <label className="text-sm font-medium">Kategori Bantuan</label>
              <Input
                placeholder="Kategori bantuan"
                maxLength={50}
                value={formData.kategori_bantuan}
                onChange={(e) =>
                  updateField('kategori_bantuan', e.target.value)
                }
                onBlur={() => validateSingleField('kategori_bantuan')}
                aria-invalid={Boolean(errors.kategori_bantuan)}
              />
              {renderFieldError('kategori_bantuan')}
            </div>
            <div className="space-y-2" data-field="tanggal_terima_bantuan">
              <label className="text-sm font-medium">
                Tanggal Terima Bantuan
              </label>
              <Input
                type="date"
                max={today}
                value={formData.tanggal_terima_bantuan}
                onChange={(e) =>
                  updateField('tanggal_terima_bantuan', e.target.value)
                }
                onBlur={() => validateSingleField('tanggal_terima_bantuan')}
                aria-invalid={Boolean(errors.tanggal_terima_bantuan)}
              />
              {renderFieldError('tanggal_terima_bantuan')}
            </div>
            <div className="space-y-2">
              <FileUpload
                label="Gambar Kondisi Tempat Tinggal"
                value={formData.gambar_kondisi_tempat_tinggal || ''}
                onChange={(url) =>
                  updateField('gambar_kondisi_tempat_tinggal', url)
                }
                bucket="anggota"
                folder="gambar-kondisi-tempat-tinggal"
                disabled={isPending}
              />
            </div>
          </div>
        </div>

        <div className="text-sm text-muted-foreground">* Field wajib diisi</div>
      </DialogBody>

      {footer}
    </form>

    <MemberSearchModal
      open={pasutriSearchOpen}
      onClose={() => setPasutriSearchOpen(false)}
      onMemberSelect={(selected) => {
        updateField('pasutri', selected.nik);
        setSelectedPasutriName(selected.nama_anggota);
        setPasutriSearchOpen(false);
      }}
    />
    </>
  );
}
