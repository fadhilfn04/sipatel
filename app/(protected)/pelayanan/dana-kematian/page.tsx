'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  Toolbar,
  ToolbarActions,
  ToolbarHeading,
} from '@/layouts/demo1/toolbar';
import { Container } from '@/components/common/container';
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  PaginationState,
  SortingState,
  useReactTable,
} from '@tanstack/react-table';
import {
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Eye,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  Upload,
  Download,
  XCircle,
  Loader2,
  Handshake,
  Settings2,
  Timer,
  ArrowLeftRight,
  Undo2,
} from 'lucide-react';
import { Card, CardFooter, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge, BadgeDot } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useDanaKematianList,
  useCreateDanaKematian,
  useUpdateDanaKematian,
  useDanaKematian,
} from '@/lib/hooks/use-dana-kematian-api';
import { DanaKematian, CreateDanaKematianInput } from '@/lib/supabase';
import { DanaKematianDetailModal } from '@/components/dana-kematian/DanaKematianDetailModal';
import { DanaKematianFormModal } from '@/components/dana-kematian/DanaKematianFormModal';
import { DanaKematianImportModal } from '@/components/dana-kematian/DanaKematianImportModal';
import { CancelSubmissionDialog } from '@/components/dana-kematian/CancelSubmissionDialog';
import { LaporanPeriodeModal } from '@/components/dana-kematian/LaporanPeriodeModal';
import { DakemConfigModal } from '@/components/dana-kematian/DakemConfigModal';
import { DurationRecapModal } from '@/components/dana-kematian/DurationRecapModal';
import { ClaimReassignDialog } from '@/components/dana-kematian/ClaimReassignDialog';
import { ToastNotification } from '@/components/anggota/ToastNotification';
import { useAnggotaList } from '@/lib/hooks/use-anggota-api';
import {
  getStatusProps,
  STATUS_FILTER_OPTIONS,
  isCancelable,
  isEditable,
} from '@/lib/workflow/dana-kematian-status';
import {
  getClaimBadge,
  canClaimClaim,
  canEditClaim,
  DAKEM_CLAIM_BADGE_LABELS,
} from '@/lib/server/dakem-claim-rules';
import { useUserPermissions } from '@/lib/hooks/use-user-permissions';

export default function DanaKematianPage() {
  // State
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [sorting, setSorting] = useState<SortingState>([]);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Deep-link dari dashboard: /pelayanan/dana-kematian?status_proses=selesai
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const statusParam = sp.get('status_proses');
    if (statusParam) setSelectedStatus(statusParam);
  }, []);

  // Debounce search input — reset to page 1 when query changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
      setPagination(p => ({ ...p, pageIndex: 0 }));
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Modal states
  const [selectedClaim, setSelectedClaim] = useState<DanaKematian | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editClaimId, setEditClaimId] = useState<string | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [claimToCancel, setClaimToCancel] = useState<DanaKematian | null>(null);
  const [laporanPeriodeOpen, setLaporanPeriodeOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Toast state
  const [toast, setToast] = useState<{
    show: boolean;
    message: string;
    type: 'success' | 'error' | 'info';
  }>({ show: false, message: '', type: 'success' });

  // Context user untuk badge penugasan & tombol klaim
  const { canVerifyPP, permissions, role } = useUserPermissions();
  // Konfigurasi dinamis hanya untuk admin pusat (otorisasi juga ditegakkan di API).
  const isAdminConfig =
    ['admin', 'administrator', 'owner'].includes(role) ||
    permissions.includes('manage_system') ||
    permissions.includes('all_access');
  const [myCabangKode, setMyCabangKode] = useState<string | null>(null);
  const [myUserId, setMyUserId] = useState<string | null>(null);

  // Modal states (konfigurasi, rekap durasi, pengalihan penugasan)
  const [configOpen, setConfigOpen] = useState(false);
  const [durationOpen, setDurationOpen] = useState(false);
  const [reassignTarget, setReassignTarget] = useState<DanaKematian | null>(null);

  useEffect(() => {
    fetch('/api/anggota/me')
      .then(r => (r.ok ? r.json() : null))
      .then(json => {
        if (json?.data) {
          setMyCabangKode(json.data.kode_cabang || json.data.nama_cabang || null);
          setMyUserId(json.data.user_id || null);
        }
      })
      .catch(() => {});
  }, []);

  // API hooks
  const { data: danaKematianData, isLoading, refetch } = useDanaKematianList({
    search: searchQuery,
    status_proses: selectedStatus,
    tanggal_meninggal_from: dateFrom,
    tanggal_meninggal_to: dateTo,
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
  });

  // Fetch members for dropdown (only for create mode)
  const { data: membersData } = useAnggotaList({
    search: '',
    page: 1,
    limit: 1000,
  });

  // Fetch all claimed anggota IDs for duplicate prevention (batal/ditolak don't block re-submission)
  const { data: allClaimsData } = useDanaKematianList({ page: 1, limit: 10000 });
  const existingAnggotaIds = new Set(
    (allClaimsData?.data || [])
      .filter(c => c.status_proses !== 'ditolak' && c.status_proses !== 'batal')
      .map(c => c.anggota_id)
      .filter(Boolean) as string[]
  );

  const { data: editClaimData } = useDanaKematian(editClaimId || '');
  const createMutation = useCreateDanaKematian();
  const updateMutation = useUpdateDanaKematian(editClaimId || '');
  const cancelMutation = useUpdateDanaKematian(claimToCancel?.id || '');

  // Helper functions
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  const hideToast = () => {
    setToast({ show: false, message: '', type: 'success' });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // Event handlers
  const handleCreate = async (data: CreateDanaKematianInput, submitMode: 'draft' | 'lengkap') => {
    try {
      await createMutation.mutateAsync(data);
      showToast(
        submitMode === 'lengkap'
          ? 'Berkas lengkap — pengajuan dikirim ke Verifikasi Pusat'
          : 'Draft pengajuan dana kematian berhasil disimpan',
        'success'
      );
      setAddModalOpen(false);
    } catch (error) {
      console.error('Error creating claim:', error);
      showToast(
        error instanceof Error && error.message
          ? error.message
          : 'Gagal menyimpan pengajuan dana kematian',
        'error'
      );
      throw error;
    }
  };

  const handleUpdate = async (data: CreateDanaKematianInput, submitMode: 'lengkap' | 'draft') => {
    try {
      await updateMutation.mutateAsync(data);
      showToast(
        submitMode === 'lengkap'
          ? 'Berkas lengkap — pengajuan dikirim ke Verifikasi Pusat'
          : 'Data dana kematian berhasil diperbarui',
        'success'
      );
      setEditModalOpen(false);
      setEditClaimId(null);
    } catch (error) {
      console.error('Error updating claim:', error);
      showToast(
        error instanceof Error && error.message
          ? error.message
          : 'Gagal memperbarui data dana kematian',
        'error'
      );
      throw error;
    }
  };

  const handleCancelSubmission = async () => {
    if (claimToCancel) {
      try {
        await cancelMutation.mutateAsync({ status_proses: 'batal' } as any);
        showToast('Pengajuan telah dibatalkan. Data tetap tersimpan sebagai arsip.', 'success');
        setCancelConfirmOpen(false);
        setClaimToCancel(null);
      } catch (error) {
        console.error('Error canceling claim:', error);
        showToast(
          error instanceof Error && error.message ? error.message : 'Gagal membatalkan pengajuan',
          'error',
        );
      }
    }
  };

  // Klaim pengajuan tersedia untuk cabang user saat ini (race-safe di backend).
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const handleClaimAssignment = async (claimId: string) => {
    setClaimingId(claimId);
    try {
      const res = await fetch(`/api/dana-kematian/${claimId}/claim`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) {
        showToast(json?.error || 'Gagal mengklaim pengajuan', 'error');
      } else {
        showToast(json?.message || 'Pengajuan berhasil diklaim', 'success');
        await refetch();
      }
    } catch (error) {
      console.error('Error claiming assignment:', error);
      showToast('Gagal mengklaim pengajuan', 'error');
    } finally {
      setClaimingId(null);
    }
  };

  // Lepas pengajuan kembali ke tersedia (hanya cabang pemilik).
  const [releasingId, setReleasingId] = useState<string | null>(null);

  const handleRelease = async (claimId: string) => {
    setReleasingId(claimId);
    try {
      const res = await fetch(`/api/dana-kematian/${claimId}/claim`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) {
        showToast(json?.error || 'Gagal melepas pengajuan', 'error');
      } else {
        showToast(json?.message || 'Pengajuan dilepas ke status tersedia', 'success');
        await refetch();
      }
    } catch (error) {
      console.error('Error releasing assignment:', error);
      showToast('Gagal melepas pengajuan', 'error');
    } finally {
      setReleasingId(null);
    }
  };

  // Export the currently filtered submissions to XLSX
  const handleExport = async () => {
    setIsExporting(true);
    try {
      // Fetch all rows matching the active filters
      const params = new URLSearchParams();
      if (searchQuery) params.set('search', searchQuery);
      if (selectedStatus && selectedStatus !== 'all') params.set('status_proses', selectedStatus);
      if (dateFrom) params.set('tanggal_meninggal_from', dateFrom);
      if (dateTo) params.set('tanggal_meninggal_to', dateTo);
      params.set('page', '1');
      params.set('limit', '10000');

      const res = await fetch(`/api/dana-kematian?${params.toString()}`);
      if (!res.ok) throw new Error('Gagal mengambil data');
      const json = await res.json();
      const rows: DanaKematian[] = json.data || [];

      const XLSX = await import('xlsx');
      const worksheet = XLSX.utils.json_to_sheet(
        rows.map((row, index) => ({
          'NO': index + 1,
          'NIK': (row as any).anggota?.nik || '',
          'NAMA ANGGOTA': row.nama_anggota,
          'CABANG': row.cabang_asal_melapor || '',
          'TGL MENINGGAL': formatDate(row.tanggal_meninggal),
          'AHLI WARIS': row.nama_ahli_waris,
          'STATUS AHLI WARIS': row.status_ahli_waris || '',
          'BESARAN DANA': row.besaran_dana_kematian,
          'STATUS': getStatusProps(row.status_proses).label,
          'TGL DIBUAT': formatDate(row.created_at),
        }))
      );
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Dana Kematian');
      const timestamp = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(workbook, `dana_kematian_${timestamp}.xlsx`);
      showToast(`Berhasil mengekspor ${rows.length} data pengajuan`, 'success');
    } catch (error) {
      console.error('Error exporting data:', error);
      showToast('Gagal mengekspor data', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  // Table columns
  const columns = useMemo<ColumnDef<DanaKematian>[]>(
    () => [
      {
        accessorKey: 'no',
        header: 'NO',
        cell: ({ row }) => row.index + 1 + pagination.pageIndex * pagination.pageSize,
      },
      {
        id: 'nik',
        header: 'NIK',
        cell: ({ row }) => {
          const nik = (row.original as any).anggota?.nik;
          return <span className="font-mono text-xs text-muted-foreground">{nik || '—'}</span>;
        },
      },
      {
        accessorKey: 'nama_anggota',
        header: 'NAMA',
        cell: ({ row }) => <div className="font-medium text-xs sm:text-sm">{row.original.nama_anggota}</div>,
      },
      {
        accessorKey: 'cabang_asal_melapor',
        header: 'CABANG',
        cell: ({ row }) => (
          <span className="text-xs sm:text-sm text-muted-foreground">{row.original.cabang_asal_melapor || '—'}</span>
        ),
      },
      {
        accessorKey: 'tanggal_meninggal',
        header: 'TGL MENINGGAL',
        cell: ({ row }) => <span className="text-xs sm:text-sm whitespace-nowrap">{formatDate(row.original.tanggal_meninggal)}</span>,
      },
      {
        accessorKey: 'nama_ahli_waris',
        header: 'AHLI WARIS',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-xs sm:text-sm">{row.original.nama_ahli_waris}</div>
            <div className="text-xs text-muted-foreground">{row.original.status_ahli_waris}</div>
          </div>
        ),
      },
      {
        accessorKey: 'status_proses',
        header: 'STATUS',
        cell: ({ row }) => {
          const props = getStatusProps(row.original.status_proses);
          return (
            <Badge variant={props.variant} appearance="ghost" className="text-xs">
              <BadgeDot />
              {props.label}
            </Badge>
          );
        },
      },
      {
        id: 'penugasan',
        header: 'PENUGASAN',
        cell: ({ row }) => {
          const claim = row.original;
          const badge = getClaimBadge(
            {
              claim_status: claim.claim_status,
              cabang_pemilik_kode: claim.cabang_pemilik_kode,
              cabang_asal_melapor: claim.cabang_asal_melapor,
              status_proses: claim.status_proses,
            },
            { isPusat: canVerifyPP, userId: myUserId, kodeCabang: myCabangKode },
          );
          const variant =
            badge === 'milik_cabang_sendiri'
              ? 'success'
              : badge === 'diklaim_cabang_lain'
              ? 'warning'
              : 'secondary';
          return (
            <Badge variant={variant} appearance="light" className="text-xs whitespace-nowrap">
              {DAKEM_CLAIM_BADGE_LABELS[badge]}
            </Badge>
          );
        },
      },
      {
        id: 'actions',
        header: 'AKSI',
        cell: ({ row }) => {
          const status = row.original.status_proses;
          const claim = row.original;
          const cancelable = isCancelable(status);
          const actorContext = { isPusat: canVerifyPP, userId: myUserId, kodeCabang: myCabangKode };
          // Edit/batal hanya untuk cabang pemilik pengajuan (atau Pusat).
          const owned =
            canVerifyPP ||
            (myCabangKode !== null &&
              canEditClaim(
                {
                  claim_status: claim.claim_status,
                  cabang_pemilik_kode: claim.cabang_pemilik_kode,
                  cabang_asal_melapor: claim.cabang_asal_melapor,
                  status_proses: status,
                },
                actorContext,
              ).allowed);
          const editable = isEditable(status) && owned;
          const claimable =
            !canVerifyPP &&
            myCabangKode !== null &&
            canClaimClaim(
              {
                claim_status: claim.claim_status,
                cabang_pemilik_kode: claim.cabang_pemilik_kode,
                cabang_asal_melapor: claim.cabang_asal_melapor,
                status_proses: status,
              },
              actorContext,
            ).allowed;
          return (
            <div className="flex items-center gap-1 sm:gap-2">
              <Button
                mode="icon"
                variant="dim"
                size="sm"
                className="h-6 w-6 sm:h-7 sm:w-7"
                title="Lihat Detail"
                onClick={() => {
                  setSelectedClaim(row.original);
                  setDetailModalOpen(true);
                }}
              >
                <FileText className="h-3 w-3 sm:h-4 sm:w-4" />
              </Button>

              {editable && (
                <Button
                  mode="icon"
                  variant="dim"
                  size="sm"
                  className="h-6 w-6 sm:h-7 sm:w-7"
                  title="Edit"
                  onClick={() => {
                    setEditClaimId(row.original.id);
                    setEditModalOpen(true);
                  }}
                >
                  <Pencil className="h-3 w-3 sm:h-4 sm:w-4" />
                </Button>
              )}

              {/* Klaim pengajuan tersedia untuk cabang user */}
              {claimable && (
                <Button
                  mode="icon"
                  variant="dim"
                  size="sm"
                  className="h-6 w-6 sm:h-7 sm:w-7"
                  title="Klaim Pengajuan"
                  disabled={claimingId === row.original.id}
                  onClick={() => handleClaimAssignment(row.original.id)}
                >
                  {claimingId === row.original.id ? (
                    <Loader2 className="h-3 w-3 sm:h-4 sm:w-4 animate-spin" />
                  ) : (
                    <Handshake className="h-3 w-3 sm:h-4 sm:w-4" />
                  )}
                </Button>
              )}

              {/* Lepas penugasan — cabang pemilik, hanya tahap sebelum submit */}
              {!canVerifyPP &&
                claim.claim_status === 'diklaim' &&
                owned &&
                ['draft', 'dilaporkan', 'verifikasi_cabang'].includes(String(status)) && (
                  <Button
                    mode="icon"
                    variant="dim"
                    size="sm"
                    className="h-6 w-6 sm:h-7 sm:w-7"
                    title="Lepas Penugasan"
                    disabled={releasingId === row.original.id}
                    onClick={() => handleRelease(row.original.id)}
                  >
                    {releasingId === row.original.id ? (
                      <Loader2 className="h-3 w-3 sm:h-4 sm:w-4 animate-spin" />
                    ) : (
                      <Undo2 className="h-3 w-3 sm:h-4 sm:w-4" />
                    )}
                  </Button>
                )}

              {/* Alihkan kepemilikan — hanya Pusat */}
              {canVerifyPP && claim.claim_status === 'diklaim' && (
                <Button
                  mode="icon"
                  variant="dim"
                  size="sm"
                  className="h-6 w-6 sm:h-7 sm:w-7"
                  title="Alihkan Kepemilikan"
                  onClick={() => setReassignTarget(row.original)}
                >
                  <ArrowLeftRight className="h-3 w-3 sm:h-4 sm:w-4" />
                </Button>
              )}

              {/* Batal — replaces "Hapus": sets status Batal, keeps the record */}
              {cancelable && owned && (
                <Button
                  mode="icon"
                  variant="destructive"
                  size="sm"
                  className="h-6 w-6 sm:h-7 sm:w-7"
                  title="Batal"
                  onClick={() => {
                    setClaimToCancel(row.original);
                    setCancelConfirmOpen(true);
                  }}
                >
                  <XCircle className="h-3 w-3 sm:h-4 sm:w-4" />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [pagination.pageIndex, pagination.pageSize, canVerifyPP, myCabangKode, myUserId, claimingId, releasingId]
  );

  const table = useReactTable({
    columns,
    data: danaKematianData?.data || [],
    pageCount: danaKematianData?.pagination?.totalPages || 1,
    getRowId: (row: DanaKematian) => row.id,
    state: { pagination, sorting },
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: true,
  });

  const filteredData = danaKematianData?.data || [];
  const totalCount = danaKematianData?.pagination?.total || 0;

  return (
    <Fragment>
      <Container>
        <Toolbar>
          <ToolbarHeading title="Dana Kematian" description="Kelola dana kematian anggota" />
          <ToolbarActions />
        </Toolbar>
      </Container>

      <Container>
        <Card>
          <CardHeader className="flex-col flex-wrap sm:flex-row items-stretch sm:items-center py-5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 w-full">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {/* Search */}
                <div className="relative">
                  <Search className="size-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder="Cari nama, NIK, atau ahli waris..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="ps-9 w-full sm:w-64"
                  />
                  {searchInput.length > 0 && (
                    <Button
                      mode="icon"
                      variant="dim"
                      className="absolute end-1.5 top-1/2 -translate-y-1/2 h-6 w-6"
                      onClick={() => setSearchInput('')}
                    >
                      ×
                    </Button>
                  )}
                </div>

                {/* Status Filter */}
                <Select
                  onValueChange={(value) => {
                    setSelectedStatus(value);
                    setPagination({ ...pagination, pageIndex: 0 });
                  }}
                  value={selectedStatus}
                >
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Status</SelectItem>
                    {STATUS_FILTER_OPTIONS.map(status => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Date Range Filter */}
                {/* <Input
                  type="date"
                  placeholder="Dari tanggal"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPagination({ ...pagination, pageIndex: 0 });
                  }}
                  className="w-full sm:w-auto"
                />
                <Input
                  type="date"
                  placeholder="Sampai tanggal"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPagination({ ...pagination, pageIndex: 0 });
                  }}
                  className="w-full sm:w-auto"
                /> */}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 flex-wrap">
                {isAdminConfig && (
                  <Button variant="outline" onClick={() => setConfigOpen(true)}>
                    <Settings2 />
                    <span className="hidden lg:inline">Konfigurasi</span>
                  </Button>
                )}
                <Button variant="outline" onClick={() => setDurationOpen(true)}>
                  <Timer />
                  <span className="hidden lg:inline">Rekap Durasi</span>
                </Button>
                <Button variant="outline" onClick={() => setLaporanPeriodeOpen(true)}>
                  <FileText />
                  <span className="hidden lg:inline">Laporan Periode</span>
                </Button>
                <Button variant="outline" onClick={() => setImportModalOpen(true)}>
                  <Upload />
                  <span className="hidden lg:inline">Import Data</span>
                </Button>
                <Button variant="outline" onClick={handleExport} disabled={isExporting}>
                  {isExporting ? <Loader2 className="animate-spin" /> : <Download />}
                  <span className="hidden lg:inline">Export Data</span>
                </Button>
                <Button onClick={() => setAddModalOpen(true)}>
                  <Plus />
                  <span className="hidden sm:inline">Pengajuan Dana Kematian</span>
                  <span className="sm:hidden">Pengajuan</span>
                </Button>
              </div>
            </div>
          </CardHeader>

          {/* Table */}
          <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      const columnId = header.column.id;
                      const accessorKey = (header.column.columnDef as any).accessorKey as string;
                      const hideOnMobile = columnId === 'no' || accessorKey === 'tanggal_meninggal' || accessorKey === 'nama_ahli_waris';
                      return (
                        <TableHead
                          key={header.id}
                          className={`${hideOnMobile ? 'hidden sm:table-cell' : ''} px-3 py-3 text-xs sm:px-4 sm:py-3 sm:text-sm`}
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-24 text-center">
                      Memuat data...
                    </TableCell>
                  </TableRow>
                ) : table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id} data-state={row.getIsSelected() && 'selected'}>
                      {row.getVisibleCells().map((cell) => {
                        const columnId = cell.column.id;
                        const accessorKey = (cell.column.columnDef as any).accessorKey as string;
                        const hideOnMobile = columnId === 'no' || columnId === 'nik' || accessorKey === 'tanggal_meninggal' || accessorKey === 'besaran_dana_kematian';
                        return (
                          <TableCell
                            key={cell.id}
                            className={`${hideOnMobile ? 'hidden sm:table-cell' : ''} px-3 py-3 text-xs sm:px-4 sm:py-3 sm:text-sm`}
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-24 text-center">
                      Tidak ada data ditemukan.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <CardFooter className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 py-4">
            <div className="text-xs sm:text-sm text-muted-foreground text-center sm:text-left">
              <div className="sm:hidden">
                {pagination.pageIndex * pagination.pageSize + 1}-{Math.min((pagination.pageIndex + 1) * pagination.pageSize, totalCount)} dari {totalCount}
              </div>
              <div className="hidden sm:block">
                Menampilkan {pagination.pageIndex * pagination.pageSize + 1} -{' '}
                {Math.min((pagination.pageIndex + 1) * pagination.pageSize, totalCount)} dari {totalCount}{' '}
                data
              </div>
            </div>

            <div className="flex items-center justify-center gap-1 sm:gap-2">
              <Button
                mode="icon"
                variant="dim"
                size="sm"
                onClick={() => table.setPageIndex(0)}
                disabled={!table.getCanPreviousPage()}
                className="h-8 w-8 sm:h-9 sm:w-9"
              >
                <ChevronsLeft className="h-3 w-3 sm:h-4 sm:w-4" />
              </Button>
              <Button
                mode="icon"
                variant="dim"
                size="sm"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                className="h-8 w-8 sm:h-9 sm:w-9"
              >
                <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4" />
              </Button>

              <div className="text-xs sm:text-sm text-muted-foreground px-2">
                <span className="hidden sm:inline">Halaman </span>{table.getState().pagination.pageIndex + 1}<span className="hidden sm:inline"> dari {table.getPageCount()}</span>
              </div>

              <Button
                mode="icon"
                variant="dim"
                size="sm"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                className="h-8 w-8 sm:h-9 sm:w-9"
              >
                <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
              </Button>
              <Button
                mode="icon"
                variant="dim"
                size="sm"
                onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                disabled={!table.getCanNextPage()}
                className="h-8 w-8 sm:h-9 sm:w-9"
              >
                <ChevronsRight className="h-3 w-3 sm:h-4 sm:w-4" />
              </Button>

              <Select
                value={String(pagination.pageSize)}
                onValueChange={(value) => setPagination({ ...pagination, pageSize: Number(value) })}
              >
                <SelectTrigger className="w-14 sm:w-16 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="30">30</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardFooter>
        </Card>
      </Container>

      {/* Modals */}
      <DanaKematianDetailModal
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        claim={selectedClaim}
        onRefresh={() => refetch()}
      />
      <DanaKematianImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onSuccess={() => refetch()}
      />
      <DanaKematianFormModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSubmit={handleCreate}
        mode="create"
        isPending={createMutation.isPending}
        members={membersData?.data || []}
        existingAnggotaIds={existingAnggotaIds}
      />
      <DanaKematianFormModal
        open={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          setEditClaimId(null);
        }}
        onSubmit={handleUpdate}
        claim={editClaimData as any}
        mode="edit"
        isPending={updateMutation.isPending}
        members={[]}
      />
      <CancelSubmissionDialog
        open={cancelConfirmOpen}
        onClose={() => {
          setCancelConfirmOpen(false);
          setClaimToCancel(null);
        }}
        onConfirm={handleCancelSubmission}
        claim={claimToCancel}
        isPending={cancelMutation.isPending}
      />

      <LaporanPeriodeModal
        open={laporanPeriodeOpen}
        onClose={() => setLaporanPeriodeOpen(false)}
      />

      <DakemConfigModal open={configOpen} onClose={() => setConfigOpen(false)} />

      <DurationRecapModal open={durationOpen} onClose={() => setDurationOpen(false)} />

      <ClaimReassignDialog
        open={!!reassignTarget}
        onClose={() => setReassignTarget(null)}
        claimId={reassignTarget?.id ?? null}
        currentOwner={(reassignTarget as any)?.cabang_pemilik_kode || null}
        onDone={() => refetch()}
      />

      {/* Toast Notification */}
      <ToastNotification show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />
    </Fragment>
  );
}
