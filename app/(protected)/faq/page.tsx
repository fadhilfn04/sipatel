'use client';

import { Fragment, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FileText,
  HelpCircle,
  KeyRound,
  LifeBuoy,
  Search,
  ShieldCheck,
  UserRoundPen,
  Wallet,
  X,
} from 'lucide-react';
import {
  FAQ_CATEGORIES,
  FAQ_ITEMS,
  type FaqCategoryId,
} from '@/lib/data/faq-data';
import { Container } from '@/components/common/container';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Toolbar, ToolbarHeading } from '@/layouts/demo1/toolbar';

const QUICK_LINKS = [
  {
    title: 'Ubah Data Pribadi',
    description: 'Alamat, kontak, E-KTP, KK, NPWP, dan BPJS',
    href: '/keanggotaan/perubahan-data-pribadi',
    icon: UserRoundPen,
  },
  {
    title: 'Penggantian Rekening',
    description: 'Ganti bank/no. rekening dengan histori aman',
    href: '/keanggotaan/penggantian-rekening',
    icon: Wallet,
  },
  {
    title: 'Ketersediaan Iuran',
    description: 'Input nomor & unggah scan iuran',
    href: '/keanggotaan/ketersediaan-iuran',
    icon: FileText,
  },
  {
    title: 'Dana Kematian',
    description: 'Pengajuan & pantau status santunan',
    href: '/pelayanan/dana-kematian',
    icon: ShieldCheck,
  },
  {
    title: 'Akun & Kata Sandi',
    description: 'Ganti avatar, email, atau kata sandi',
    href: '/user-management/account/security',
    icon: KeyRound,
  },
];

export default function FaqPage() {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | FaqCategoryId>(
    'all',
  );
  const [openIds, setOpenIds] = useState<string[]>([
    'umum-apa-itu-sipatel',
    'keanggotaan-perubahan-data-pribadi',
    'dakem-besaran-tarif',
  ]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: FAQ_ITEMS.length };
    for (const item of FAQ_ITEMS) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredItems = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      if (!keyword) return true;
      const hay = [
        item.question,
        item.answer,
        ...(item.steps || []),
        item.note || '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(keyword);
    });
  }, [search, activeCategory]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const expandAll = () => {
    setOpenIds(filteredItems.map((item) => item.id));
  };

  const collapseAll = () => {
    setOpenIds([]);
  };

  const getCategoryLabel = (id: FaqCategoryId) =>
    FAQ_CATEGORIES.find((cat) => cat.id === id)?.label ?? id;

  return (
    <Fragment>
      <Container>
        <Toolbar>
          <ToolbarHeading />
        </Toolbar>
      </Container>

      <Container>
        <div className="space-y-6 pb-10">
          {/* Hero / Header Ramah Pengguna */}
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="p-6 sm:p-8">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full bg-background px-3 py-1 text-sm font-medium text-primary border border-primary/20">
                    <HelpCircle className="h-4 w-4" />
                    Pusat Bantuan SIPATEL
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    Pertanyaan yang Sering Diajukan (FAQ)
                  </h1>
                  <p className="text-base text-muted-foreground leading-relaxed">
                    Selamat datang, Bapak/Ibu. Halaman ini berisi panduan singkat
                    dan jelas untuk menggunakan aplikasi{' '}
                    <strong>SIPATEL (Sistem Informasi P2TEL)</strong> — mulai
                    dari mengubah data pribadi, mengunggah dokumen iuran, hingga
                    pengajuan Dana Kematian.
                  </p>
                </div>
              </div>

              {/* Search Bar Besar & Jelas */}
              <div className="relative mt-6 max-w-2xl">
                <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ketik pertanyaan atau kata kunci (contoh: rekening, iuran, dana kematian, password)..."
                  className="h-12 pl-12 pr-12 text-base bg-background"
                  aria-label="Cari pertanyaan FAQ"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-5 w-5" />
                  </button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Akses Cepat */}
          <div>
            <h2 className="mb-3 text-lg font-semibold">
              Akses Cepat Menu Populer
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {QUICK_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent/40"
                  >
                    <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold group-hover:text-primary flex items-center justify-between gap-1">
                      <span>{item.title}</span>
                      <ArrowRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5" />
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Filter Kategori */}
          <Card>
            <CardHeader className="pb-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-lg">
                    Daftar Pertanyaan & Jawaban
                  </CardTitle>
                  <CardDescription className="text-sm">
                    Klik salah satu pertanyaan di bawah ini untuk membuka atau
                    menutup jawabannya.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={expandAll}
                    disabled={filteredItems.length === 0}
                  >
                    Buka Semua
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={collapseAll}
                    disabled={openIds.length === 0}
                  >
                    Tutup Semua
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant={activeCategory === 'all' ? 'primary' : 'outline'}
                  onClick={() => setActiveCategory('all')}
                >
                  Semua ({categoryCounts.all})
                </Button>
                {FAQ_CATEGORIES.map((category) => (
                  <Button
                    key={category.id}
                    type="button"
                    size="sm"
                    variant={
                      activeCategory === category.id ? 'primary' : 'outline'
                    }
                    onClick={() => setActiveCategory(category.id)}
                  >
                    {category.label} ({categoryCounts[category.id] || 0})
                  </Button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {filteredItems.length === 0 ? (
                <div className="rounded-xl border border-dashed p-10 text-center space-y-2">
                  <HelpCircle className="mx-auto h-10 w-10 text-muted-foreground/40" />
                  <p className="text-base font-medium">
                    Pertanyaan yang Bapak/Ibu cari belum ditemukan.
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Coba gunakan kata kunci lain yang lebih singkat, misalnya{' '}
                    <strong>rekening</strong>, <strong>iuran</strong>,{' '}
                    <strong>mutasi</strong>, atau <strong>password</strong>.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => {
                      setSearch('');
                      setActiveCategory('all');
                    }}
                  >
                    Tampilkan Semua Pertanyaan
                  </Button>
                </div>
              ) : (
                filteredItems.map((item) => {
                  const isOpen = openIds.includes(item.id) || search.trim().length > 0;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border transition-colors ${
                        isOpen
                          ? 'border-primary/30 bg-accent/20'
                          : 'bg-card hover:bg-accent/20'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        aria-expanded={isOpen}
                        className="flex w-full items-start justify-between gap-4 p-4 sm:p-5 text-left cursor-pointer"
                      >
                        <div className="space-y-1.5">
                          <Badge variant="secondary" className="text-xs font-normal">
                            {getCategoryLabel(item.category)}
                          </Badge>
                          <p className="text-base font-semibold leading-snug">
                            {item.question}
                          </p>
                        </div>
                        <span className="mt-1 shrink-0 rounded-full border bg-background p-1.5 text-muted-foreground">
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </span>
                      </button>

                      {isOpen && (
                        <div className="border-t px-4 pb-5 pt-4 sm:px-5 space-y-3 text-base leading-relaxed">
                          <p className="text-foreground/90">{item.answer}</p>

                          {item.steps && item.steps.length > 0 && (
                            <ul className="space-y-2 rounded-lg bg-background/80 border p-4 text-sm sm:text-base">
                              {item.steps.map((step, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2.5"
                                >
                                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                                    {idx + 1}
                                  </span>
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {item.note && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                              <strong>Catatan penting:</strong> {item.note}
                            </div>
                          )}

                          {item.linkHref && item.linkLabel && (
                            <div className="pt-1">
                              <Button asChild variant="outline" size="sm">
                                <Link href={item.linkHref}>
                                  {item.linkLabel}
                                  <ArrowRight className="ml-1.5 h-4 w-4" />
                                </Link>
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Kartu Bantuan Lanjutan */}
          <Card className="border-border bg-muted/30">
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <LifeBuoy className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold">
                    Masih membutuhkan bantuan lebih lanjut?
                  </h3>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                    Silakan hubungi <strong>Pengurus Cabang (PC)</strong>{' '}
                    setempat atau <strong>Administrator SIPATEL Pusat</strong>.
                    Sertakan nama menu, NIK/nama anggota terkait, dan foto pesan
                    kendala (bila ada) agar dapat dibantu dengan lebih cepat.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </Container>
    </Fragment>
  );
}
