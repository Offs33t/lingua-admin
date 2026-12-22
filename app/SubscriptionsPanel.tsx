import { createClient } from "@/lib/supabase/server";
import TopUpWalletForm from "./TopUpWalletForm";

export default async function SubscriptionsPanel() {
  const supabase = await createClient();

  const { data: wallets } = await supabase
    .from("profiles")
    .select("id, full_name, wallet_balance")
    .gt("wallet_balance", 0)
    .order("wallet_balance", { ascending: false });

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-5 text-white backdrop-blur-xl">
      <h2 className="text-xl font-bold">المحفظة وشحن الرصيد</h2>
      <p className="mt-1 text-xs text-gray-400">
        اشحن رصيد محفظة الطالب بإيميله ليتمكن من شراء الكورسات التي يريدها من رصيده.
      </p>

      <TopUpWalletForm />

      <div className="mt-5">
        <h3 className="text-sm font-bold text-gray-200">أرصدة الطلاب الحالية</h3>
        <ul className="mt-2 space-y-2">
          {(wallets ?? []).length === 0 && (
            <li className="text-xs text-gray-400">لا يوجد طلاب برصيد موجب حالياً.</li>
          )}
          {(wallets ?? []).map((w) => (
            <li
              key={w.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#090A0F]/80 px-3.5 py-2 text-sm"
            >
              <span className="font-medium text-white">
                {(w.full_name as string | null) ?? "طالب"}
              </span>
              <span className="rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-bold text-emerald-300">
                {Number(w.wallet_balance ?? 0)} ج.م
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}