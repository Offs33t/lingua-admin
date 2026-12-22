import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import SubmitButton from "@/app/components/SubmitButton";
import { approvePayment, rejectPayment } from "./actions";

function buildWhatsAppUrl(phone: string | null | undefined, message: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const normalized = digits.startsWith("0") ? `2${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

const PLAN_NAMES: Record<string, string> = {
  monthly: "شهري",
  term: "ترم",
  yearly: "سنوي",
  wallet: "شحن محفظة",
};

export default async function PaymentRequests() {
  await connection();
  const supabase = await createClient();

  const { data: reqs } = await supabase
    .from("payment_requests")
    .select("id, user_id, plan, days, amount, note, created_at")
    .eq("status", "pending")
    .order("created_at");

  const ids = Array.from(new Set((reqs ?? []).map((r) => r.user_id as string)));
  const { data: profiles } = ids.length
    ? await supabase
        .from("profiles")
        .select("id, full_name, phone")
        .in("id", ids)
    : {
        data: [] as {
          id: string;
          full_name: string | null;
          phone: string | null;
        }[],
      };

  const profileOf = (id: string) => (profiles ?? []).find((p) => p.id === id);
  const nameOf = (id: string) => profileOf(id)?.full_name ?? "طالب";

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-5 text-white backdrop-blur-xl">
      <h2 className="text-xl font-bold">
        طلبات الدفع وشحن المحفظة{" "}
        {(reqs ?? []).length > 0 && (
          <span className="rounded-full bg-brand px-2 py-0.5 text-xs text-white">
            {(reqs ?? []).length}
          </span>
        )}
      </h2>
      <p className="mt-1 text-xs text-gray-400">
        اتأكد إن التحويل وصلك قبل الموافقة، والموافقة بتضيف المبلغ لمحفظة الطالب تلقائياً.
      </p>
      <ul className="mt-4 space-y-2">
        {(reqs ?? []).length === 0 && (
          <li className="text-sm text-gray-400">مفيش طلبات جديدة.</li>
        )}
        {(reqs ?? []).map((r) => {
          const val =
            r.amount !== null && r.amount !== undefined
              ? `${Number(r.amount)} ج.م`
              : `${r.days} يوم`;
          return (
            <li
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#090A0F]/80 px-3.5 py-2.5 text-sm"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-white">
                    {nameOf(r.user_id as string)}
                  </span>
                  <span className="text-xs text-gray-300">
                    {PLAN_NAMES[r.plan as string] ?? String(r.plan ?? "طلب")} · {val} ·{" "}
                    {new Date(r.created_at as string).toLocaleDateString("ar-EG")}
                  </span>
                </div>
                {typeof r.note === "string" && r.note.trim() && (
                  <p className="text-xs text-amber-300/90">
                    ملاحظة / رقم التحويل: {r.note.trim()}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const prof = profileOf(r.user_id as string);
                  const waUrl = buildWhatsAppUrl(
                    prof?.phone,
                    `أهلاً ${nameOf(r.user_id as string)}، تم مراجعة طلب شحن محفظتك بقيمة ${val} على منصة Lingua بنجاح ✓`
                  );
                  return waUrl ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full bg-green-500/20 px-3 py-1 text-xs font-semibold text-green-300 transition hover:bg-green-500/30"
                    >
                      واتساب
                    </a>
                  ) : null;
                })()}
                <form action={approvePayment}>
                  <input type="hidden" name="id" value={r.id as string} />
                  <SubmitButton
                    idleLabel="موافقة ✓"
                    pendingLabel="جاري..."
                    className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/30 active:scale-95"
                  />
                </form>
                <form action={rejectPayment}>
                  <input type="hidden" name="id" value={r.id as string} />
                  <SubmitButton
                    idleLabel="رفض"
                    pendingLabel="جاري..."
                    className="rounded-full bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/30 active:scale-95"
                  />
                </form>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}