"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import LinguaBrandMotion from "./LinguaBrandMotion";

/**
 * Smooth brand route loader overlay triggered on internal link navigation
 * and auto-dismissed immediately when the next route finishes rendering.
 */
export default function BrandRouteLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;

  // Store the routeKey from which navigation started; once routeKey changes,
  // navigating automatically becomes false without setState inside an effect.
  const [navigatingFrom, setNavigatingFrom] = useState<string | null>(null);
  const navigating = navigatingFrom !== null && navigatingFrom === routeKey;

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        anchor.target === "_blank"
      ) {
        return;
      }
      if (href === pathname) return;
      setNavigatingFrom(routeKey);
    }

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [pathname, routeKey]);

  useEffect(() => {
    if (!navigating) return;
    const safety = setTimeout(() => setNavigatingFrom(null), 6000);
    return () => clearTimeout(safety);
  }, [navigating]);

  if (!navigating) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[110] flex items-center justify-center bg-[#090A0F]/65 backdrop-blur-sm">
      <div className="rounded-3xl border border-white/[0.08] bg-[#11131C]/95 px-8 py-6 shadow-2xl">
        <LinguaBrandMotion variant="loader" label="جاري تحميل الصفحة..." />
      </div>
    </div>
  );
}
