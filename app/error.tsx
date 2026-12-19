"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-6 py-12 text-ink">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-xl shadow-brand/10 ring-1 ring-blush">
        <p className="text-4xl">⚠️</p>
        <h1 className="mt-4 text-2xl font-bold">حصل خطأ غير متوقع</h1>
        <p className="mt-2 text-sm text-muted">
          معلش، في مشكلة بسيطة حصلت أثناء تحميل الصفحة. تقدر تحاول تاني دلوقتي.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-shine rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand/20 transition hover:bg-brand-dark active:scale-95"
          >
            جرّب تاني
          </button>
          <Link
            href="/"
            className="rounded-full border border-brand/30 bg-cream px-6 py-2.5 text-sm font-semibold text-brand transition hover:bg-blush active:scale-95"
          >
            الرئيسية
          </Link>
        </div>
      </div>
    </main>
  );
}
