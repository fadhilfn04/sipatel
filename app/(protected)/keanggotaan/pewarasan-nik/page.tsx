'use client';

import { Fragment, useState, useMemo } from 'react';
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
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  History,
} from 'lucide-react';
import { Card, CardFooter, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge, BadgeDot } from '@/components/ui/badge';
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
import { useNikKepemilikanList } from '@/lib/hooks/use-nik-inheritance-api';
import { toast } from 'sonner';

export default function PewarisanNikPage() {
  // State
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [sorting, setSorting] = useState<SortingState>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);

  // API hooks — gunakan nik_kepemilikan agar seluruh kolom ahli waris & histori tampil akurat
  const { data: kepemilikanData, isLoading } = useNikKepemilikanList({
    search: searchQuery.trim() || undefined,
    status: statusFilter,
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
  });

  // Ambil riwayat lengkap untuk NIK yang sedang dibuka di modal detail
  const { data: historyData, isLoading: historyLoading } = useNikKepemilikanList(
    selectedRecord
      ? { nik_id: selectedRecord.nik_id, page: 1, limit: 100 }
      : { page: 1, limit: 1 },
  );

  // Helper functions
  const getStatusProps = (status: string) => {
    const statusMap: Record<string, { variant: 'success' | 'destructive' | 'warning' | 'secondary'; label: string }> = {
      aktif: { variant: 'success', label: 'Aktif' },
      non_aktif: { variant: 'secondary', label: 'Non-Aktif' },
      meninggal: { variant: 'destructive', label: 'Meninggal' },
      dicabut: { variant: 'warning', label: 'Dicabut' },
    };
    return statusMap[status] || { variant: 'secondary', label: status };
  };

  const getHubunganLabel = (hubungan: string | null) => {
    if (!hubungan) return '-';
    const hubunganMap: Record<string, string> = {
      istri: 'Istri',
      suami: 'Suami',
      anak_1: 'Anak 1',
      anak_2: 'Anak 2',
      anak_3: 'Anak 3',
    };
    return hubunganMap[hubungan] || hubungan;
  };

  const handleExportCsv = () => {
    const rows = kepemilikanData?.data || [];
    if (rows.length === 0) {
      toast.info('Tidak ada data untuk diekspor');
      return;
    }

    const header = [
      'NIK',
      'Nama Ahli Waris',
      'Hubungan',
      'Status',
      'Pemilik Aktif',
      'Tanggal Mulai',
      'Tanggal Selesai',
    ];
    const escapeCsv = (val: unknown) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const lines = [
      header.map(escapeCsv).join(','),
      ...rows.map((row: any) =>
        [
          row.nik_master?.nik || '',
          row.anggota_id || '',
          getHubunganLabel(row.hubungan),
          getStatusProps(row.status).label,
          row.is_current ? 'Ya' : 'Tidak',
          row.tanggal_mulai || '',
          row.tanggal_selesai || 'Sekarang',
        ]
          .map(escapeCsv)
          .join(','),
      ),
    ];

    const blob = new Blob([lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pewarisan-nik-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Data pewarisan NIK berhasil diekspor');
  };

  // Table columns
  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      {
        accessorKey: 'no',
        header: 'NO',
        cell: ({ row }) => row.index + 1 + pagination.pageIndex * pagination.pageSize,
      },
      {
        accessorKey: 'nik',
        header: 'NIK',
        cell: ({ row }) => (
          <span className="font-mono text-xs sm:text-sm">{row.original.nik_master?.nik || row.original.nik}</span>
        ),
      },
      {
        accessorKey: 'nama_anggota',
        header: 'NAMA AHLI WARIS',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-xs sm:text-sm">
              {row.original.ahli_waris_anggota?.nama_anggota || row.original.anggota_id || '-'}
            </div>
            {row.original.ahli_waris_anggota ? (
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                Tertaut ke data anggota
              </div>
            ) : (
              <div className="text-[11px] text-muted-foreground">
                Belum tertaut anggota
              </div>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'hubungan',
        header: 'HUBUNGAN',
        cell: ({ row }) => (
          <span className="text-xs sm:text-sm capitalize">
            {getHubunganLabel(row.original.hubungan)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'STATUS',
        cell: ({ row }) => {
          const props = getStatusProps(row.original.status);
          return (
            <Badge variant={props.variant} appearance="ghost" className="text-xs">
              <BadgeDot />
              {props.label}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'is_current',
        header: 'CURRENT',
        cell: ({ row }) => (
          row.original.is_current ? (
            <Badge variant="success" appearance="ghost" className="text-xs">
              Yes
            </Badge>
          ) : (
            <Badge variant="secondary" appearance="ghost" className="text-xs">
              No
            </Badge>
          )
        ),
      },
      {
        accessorKey: 'tanggal_mulai',
        header: 'TANGGAL MULAI',
        cell: ({ row }) => (
          <span className="text-xs sm:text-sm">
            {row.original.tanggal_mulai
              ? new Date(row.original.tanggal_mulai).toLocaleDateString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
              : '-'}
          </span>
        ),
      },
      {
        accessorKey: 'tanggal_selesai',
        header: 'TANGGAL SELESAI',
        cell: ({ row }) => (
          <span className="text-xs sm:text-sm">
            {row.original.tanggal_selesai
              ? new Date(row.original.tanggal_selesai).toLocaleDateString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
              : 'Sekarang'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'AKSI',
        cell: ({ row }) => (
          <div className="flex items-center gap-1 sm:gap-2">
            <Button
              mode="icon"
              variant="dim"
              size="sm"
              className="h-6 w-6 sm:h-7 sm:w-7"
              title="Lihat Riwayat Pewarisan"
              onClick={() => setSelectedRecord(row.original)}
            >
              <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [pagination.pageIndex, pagination.pageSize]
  );

  const table = useReactTable({
    columns,
    data: kepemilikanData?.data || [],
    pageCount: kepemilikanData?.pagination?.totalPages || 1,
    getRowId: (row: any) => row.id,
    state: { pagination, sorting },
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: true,
  });

  const totalCount = kepemilikanData?.pagination?.total || 0;

  return (
    <Fragment>
      <Container>
        <Toolbar>
          <ToolbarHeading title="Pewarisan NIK" description="Kelola pewarisan NIK pensiunan" />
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
                    placeholder="Cari NIK atau nama ahli waris..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                    }}
                    className="ps-9 w-full sm:w-64"
                  />
                  {searchQuery.length > 0 && (
                    <Button
                      mode="icon"
                      variant="dim"
                      className="absolute end-1.5 top-1/2 -translate-y-1/2 h-6 w-6"
                      onClick={() => setSearchQuery('')}
                    >
                      ×
                    </Button>
                  )}
                </div>

                {/* Status Filter */}
                <Select
                  onValueChange={(value) => {
                    setStatusFilter(value);
                    setPagination({ ...pagination, pageIndex: 0 });
                  }}
                  value={statusFilter}
                >
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Status</SelectItem>
                    <SelectItem value="aktif">Aktif</SelectItem>
                    <SelectItem value="non_aktif">Non-Aktif</SelectItem>
                    <SelectItem value="meninggal">Meninggal</SelectItem>
                    <SelectItem value="dicabut">Dicabut</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button
                  variant="outline"
                  className="flex-1 sm:flex-none"
                  onClick={handleExportCsv}
                >
                  <FileText className="h-4 w-4 mr-1 sm:mr-2" />
                  <span className="hidden sm:inline">Export Data</span>
                  <span className="sm:hidden">Ekspor</span>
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
                    {headerGroup.headers.map((header) => (
                      <TableHead
                        key={header.id}
                        className="px-3 py-3 text-xs sm:px-4 sm:py-3 sm:text-sm"
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    ))}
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
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell
                          key={cell.id}
                          className="px-3 py-3 text-xs sm:px-4 sm:py-3 sm:text-sm"
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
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
              <Button mode="icon" variant="dim" size="sm" onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} className="h-8 w-8 sm:h-9 sm:w-9">
                <ChevronsLeft className="h-3 w-3 sm:h-4 sm:w-4" />
              </Button>
              <Button mode="icon" variant="dim" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} className="h-8 w-8 sm:h-9 sm:w-9">
                <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4" />
              </Button>

              <div className="text-xs sm:text-sm text-muted-foreground px-2">
                <span className="hidden sm:inline">Halaman </span>{table.getState().pagination.pageIndex + 1}<span className="hidden sm:inline"> dari {table.getPageCount()}</span>
              </div>

              <Button mode="icon" variant="dim" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} className="h-8 w-8 sm:h-9 sm:w-9">
                <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
              </Button>
              <Button mode="icon" variant="dim" size="sm" onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} className="h-8 w-8 sm:h-9 sm:w-9">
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

      {/* Dialog Detail & Riwayat Pewarisan */}
      <Dialog
        open={Boolean(selectedRecord)}
        onOpenChange={(open) => {
          if (!open) setSelectedRecord(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Riwayat Pewarisan NIK
            </DialogTitle>
            <DialogDescription>
              NIK{' '}
              <span className="font-mono font-semibold text-foreground">
                {selectedRecord?.nik_master?.nik || '-'}
              </span>{' '}
              tetap sama dan tidak berubah saat diwariskan.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            {historyLoading ? (
              <p className="text-sm text-muted-foreground">Memuat riwayat...</p>
            ) : (historyData?.data || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada riwayat kepemilikan untuk NIK ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {(historyData?.data || []).map((item: any) => {
                  const statusProps = getStatusProps(item.status);
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-medium">
                          {item.ahli_waris_anggota?.nama_anggota || item.anggota_id || '-'}
                          {item.ahli_waris_anggota && (
                            <Badge variant="secondary" appearance="ghost" className="ml-2 text-xs">
                              Tertaut Anggota
                            </Badge>
                          )}
                          {item.is_current && (
                            <Badge variant="success" appearance="ghost" className="ml-2 text-xs">
                              Pemilik Aktif
                            </Badge>
                          )}
                        </p>
                        {item.pewaris_anggota && (
                          <p className="text-xs text-muted-foreground">
                            Pewaris asli: {item.pewaris_anggota.nama_anggota} ({item.pewaris_anggota.nik})
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Hubungan: {getHubunganLabel(item.hubungan)} •{' '}
                          {item.tanggal_mulai
                            ? new Date(item.tanggal_mulai).toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '-'}{' '}
                          s/d{' '}
                          {item.tanggal_selesai
                            ? new Date(item.tanggal_selesai).toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : 'Sekarang'}
                        </p>
                      </div>
                      <Badge variant={statusProps.variant} appearance="ghost" className="text-xs w-fit">
                        <BadgeDot />
                        {statusProps.label}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Tutup</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Fragment>
  );
}
