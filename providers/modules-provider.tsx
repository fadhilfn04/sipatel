'use client';

import { ReactNode } from 'react';

// Store-client demo dihapus (Fase 2 cleanup) — provider menjadi passthrough.
export function ModulesProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
