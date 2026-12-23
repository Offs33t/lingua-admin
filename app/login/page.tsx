"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import AuthBackground from "../components/AuthBackground";
import LinguaBrandMotion from "@/components/LinguaBrandMotion";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInErr || !data.user) {
        setError("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single();

      if (profile?.role !== "teacher" && profile?.role !== "admin") {
        await supabase.auth.signOut();
        setError("هذا الحساب ليس لديه صلاحية الدخول للوحة الإدارة والمدرسين.");
        setLoading(false);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("حدث خطأ أثناء تسجيل الدخول، حاول مرة أخرى.");
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090A0F] px-6 py-12 text-white">
      <AuthBackground />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#11131C]/90 p-8 shadow-2xl backdrop-blur-xl">
        <div className="text-center">
          <div className="flex justify-center">
            <LinguaBrandMotion variant="full" />
          </div>
          <p className="mt-1 inline-block rounded-full bg-[#F43F5E]/15 px-3 py-0.5 text-xs font-semibold text-[#F43F5E]">
            لوحة الإدارة والمدرسين
          </p>
          <h1 className="mt-4 text-xl font-bold">تسجيل الدخول</h1>
          <p className="mt-1 text-xs text-gray-400">
            سجّل بحساب المدرس أو الإدارة للوصول للوحة التحكم.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-300">
              البريد الإلكتروني
            </label>
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@example.com"
              className="w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-300">
              كلمة المرور
            </label>
            <input
              type="password"
              required
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-shine w-full rounded-full bg-brand py-3 text-sm font-semibold text-white shadow-lg shadow-brand/25 transition hover:bg-brand-dark active:scale-95 disabled:opacity-60"
          >
            {loading ? "جاري التحقق..." : "دخول للوحة التحكم"}
          </button>
        </form>
      </div>
    </main>
  );
}
