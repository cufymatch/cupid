'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { hasStoredSession } from '@/lib/supabase';

const TAB_ROUTES = ['/browse', '/matches', '/my-profile'];

export default function PersistentNavShell({ children }: { children?: React.ReactNode }) {
  const pathname = usePathname();
  const [canShow, setCanShow] = useState(false);

  const isTabRoute = Boolean(
    pathname && TAB_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))
  );

  useEffect(() => {
    setCanShow(hasStoredSession());
  }, [pathname]);

  if (!isTabRoute || !canShow) return <>{children}</>;

  return <Navbar>{children}</Navbar>;
}
