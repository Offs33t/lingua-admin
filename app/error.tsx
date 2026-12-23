"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("GlobalError boundary caught:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#090A0F] px-6 py-12 text-white">
      <div className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#11131C]/95 p-8 text-center shadow-2xl backdrop-blur-xl">
        <p className="text-4xl">⚠️</p>
        <h1 className="mt-4 text-2xl font-bold text-white">حصل خطأ غير متوقع</h1>
        <p className="mt-2 text-sm text-slate-400">
          معلش، في مشكلة بسيطة حصلت أثناء تحميل الصفحة. تقدر تحاول تاني دلوقتي.
        </p>
        {error?.digest && (
          <p dir="ltr" className="mt-2 font-mono text-[11px] text-slate-500">
            Ref: {error.digest}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-shine rounded-xl bg-[#F43F5E] px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#F43F5E]/25 transition hover:bg-[#E11D48] active:scale-95"
          >
            جرّب تاني
          </button>
          <Link
            href="/"
            className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-6 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 active:scale-95"
          >
            الرئيسية
          </Link>
        </div>
      </div>
    </main>
  );
}
