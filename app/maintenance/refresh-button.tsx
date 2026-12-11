'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function RefreshButton() {
  const [isReloading, setIsReloading] = useState(false);

  function handleReload() {
    setIsReloading(true);
    window.location.reload();
  }

  return (
    <Button
      type="button"
      variant="primary"
      size="lg"
      disabled={isReloading}
      onClick={handleReload}
    >
      <RefreshCw className={isReloading ? 'animate-spin' : undefined} />
      Muat Ulang Halaman
    </Button>
  );
}
