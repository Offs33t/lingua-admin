import Link from "next/link";
import AuthBackground from "./components/AuthBackground";

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6">
      <AuthBackground />
      <div className="text-center">
        <p className="animate-float font-display text-8xl font-semibold text-brand md:text-9xl">
          404
        </p>
        <h1 className="mt-4 text-2xl font-bold">الصفحة دي مش موجودة</h1>
        <p className="mt-2 text-muted">يمكن الرابط غلط أو الصفحة اتنقلت.</p>
        <Link
          href="/"
          className="btn-shine mt-8 inline-block rounded-full bg-brand px-8 py-3 font-semibold text-white shadow-lg shadow-brand/25 transition hover:-translate-y-0.5 hover:bg-brand-dark active:scale-95"
        >
          ارجع للرئيسية
        </Link>
      </div>
    </main>
  );
}