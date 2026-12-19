"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export default function NavigationProgress() {
  const pathname = usePathname();
  const [loadingFromPath, setLoadingFromPath] = useState<string | null>(null);
  const loading = loadingFromPath !== null && loadingFromPath === pathname;

  // أول ما حد يضغط على لينك داخلي
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const a = (e.target as HTMLElement).closest("a");
      if (!a) return;
      if (a.target === "_blank" || a.hasAttribute("download")) return;

      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // نفس الصفحة أو مجرد anchor (#features)
      if (url.pathname === window.location.pathname) return;

      setLoadingFromPath(window.location.pathname);
    }

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // أمان: لو حصل خطأ والصفحة ماوصلتش، يختفي بعد 8 ثواني
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setLoadingFromPath(null), 8000);
    return () => clearTimeout(t);
  }, [loading]);

  if (!loading) return null;
  return <div className="top-loader" role="progressbar" aria-label="جاري التحميل" />;
}