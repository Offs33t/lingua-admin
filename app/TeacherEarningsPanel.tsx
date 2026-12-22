"use client";

import { useActionState } from "react";
import {
  requestPayoutAction,
  updateMyTeacherProfileAction,
  type TeacherActionState,
} from "./actions";

const input =
  "w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25";

const initialState: TeacherActionState = { status: "idle" };

export type TeacherPayoutItem = {
  id: string;
  amount: number;
  method: string;
  destination: string;
  status: string;
  created_at: string;
};

export default function TeacherEarningsPanel({
  profile,
  grossTotal,
  platformFeeTotal,
  netTotal,
  availableBalance,
  commissionRate,
  salesCount,
  payouts,
}: {
  profile: {
    full_name: string;
    specialty: string;
    bio: string;
    avatar_url: string;
  };
  grossTotal: number;
  platformFeeTotal: number;
  netTotal: number;
  availableBalance: number;
  commissionRate: number;
  salesCount: number;
  payouts: TeacherPayoutItem[];
}) {
  const [payoutState, payoutAction, payoutPending] = useActionState(
    requestPayoutAction,
    initialState
  );
  const [profState, profAction, profPending] = useActionState(
    updateMyTeacherProfileAction,
    initialState
  );

  return (
    <div className="space-y-6">
      {/* Earnings Summary */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-5 text-white backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">أرباحي ومبيعاتي</h2>
            <p className="mt-0.5 text-xs text-gray-400">
              عمولة المنصة الحالية على حسابك: <b className="text-brand">{commissionRate}%</b> ·
              نصيبك الصافي: <b className="text-emerald-300">{100 - commissionRate}%</b>
            </p>
          </div>
          <span className="rounded-full bg-brand/15 px-3 py-1 text-xs font-bold text-brand">
            {salesCount} اشتراك مدفوع
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-[#1e2235] p-4">
            <p className="text-xs text-gray-400">إجمالي المبيعات</p>
            <p className="mt-1 text-xl font-bold">{grossTotal} ج.م</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#1e2235] p-4">
            <p className="text-xs text-gray-400">عمولة المنصة</p>
            <p className="mt-1 text-xl font-bold text-amber-300">{platformFeeTotal} ج.م</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#1e2235] p-4">
            <p className="text-xs text-gray-400">صافي أرباحك</p>
            <p className="mt-1 text-xl font-bold text-emerald-300">{netTotal} ج.م</p>
          </div>
          <div className="rounded-2xl border border-brand/30 bg-brand/15 p-4">
            <p className="text-xs text-rose-200">المتاح للسحب الآن</p>
            <p className="mt-1 text-xl font-bold text-white">{availableBalance} ج.م</p>
          </div>
        </div>

        {/* Request Payout Form */}
        <form
          action={payoutAction}
          className="mt-5 grid gap-3 rounded-2xl border border-white/10 bg-[#121520]/80 p-4 md:grid-cols-4"
        >
          <input
            name="amount"
            type="number"
            min="50"
            step="1"
            required
            placeholder="مبلغ السحب (ج.م)"
            className={input}
          />
          <select name="method" defaultValue="vodafone_cash" className={input}>
            <option value="vodafone_cash">فودافون كاش</option>
            <option value="instapay">إنستاباي</option>
            <option value="bank">تحويل بنكي</option>
          </select>
          <input
            name="destination"
            required
            dir="ltr"
            placeholder="رقم المحفظة / الحساب"
            className={input}
          />
          <button
            type="submit"
            disabled={payoutPending || availableBalance < 50}
            className="btn-shine rounded-full bg-brand px-5 py-2 text-xs font-bold text-white transition hover:bg-brand-dark active:scale-95 disabled:opacity-50"
          >
            {payoutPending ? "جاري الإرسال..." : "طلب سحب الأرباح"}
          </button>
          {payoutState.status !== "idle" && (
            <p
              className={`text-xs font-semibold md:col-span-4 ${
                payoutState.status === "success" ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              {payoutState.message}
            </p>
          )}
        </form>

        {payouts.length > 0 && (
          <ul className="mt-4 space-y-2">
            {payouts.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1e2235] px-3 py-2 text-xs"
              >
                <span>
                  <b className="text-white">{p.amount} ج.م</b> · {p.method} ·{" "}
                  <span dir="ltr" className="text-gray-300">{p.destination}</span>
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-bold ${
                    p.status === "paid"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : p.status === "rejected"
                      ? "bg-rose-500/20 text-rose-300"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {p.status === "paid"
                    ? "تم التحويل ✓"
                    : p.status === "rejected"
                    ? "مرفوض"
                    : "قيد المراجعة"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Teacher Public Profile Form */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-5 text-white backdrop-blur-xl">
        <h2 className="text-lg font-bold">ملفي التعريفي على المنصة</h2>
        <p className="mt-0.5 text-xs text-gray-400">
          البيانات دي بتظهر للطلاب في صفحة المدرسين وصفحتك الخاصة.
        </p>
        <form action={profAction} className="mt-4 grid gap-3 md:grid-cols-2">
          <input
            name="full_name"
            required
            defaultValue={profile.full_name}
            placeholder="الاسم المعروض للطلاب"
            className={input}
          />
          <input
            name="specialty"
            defaultValue={profile.specialty}
            placeholder="المادة / التخصص (مثلاً: الفيزياء للثانوية)"
            className={input}
          />
          <input
            name="avatar_url"
            dir="ltr"
            defaultValue={profile.avatar_url}
            placeholder="رابط صورتك الشخصية (اختياري)"
            className={`${input} md:col-span-2`}
          />
          <textarea
            name="bio"
            rows={2}
            defaultValue={profile.bio}
            placeholder="نبذة مختصرة عنك وعن أسلوب شرحك..."
            className={`${input} md:col-span-2`}
          />
          <div className="flex items-center justify-between gap-3 md:col-span-2">
            {profState.status !== "idle" ? (
              <p
                className={`text-xs font-semibold ${
                  profState.status === "success" ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {profState.message}
              </p>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={profPending}
              className="btn-shine rounded-full bg-brand px-6 py-2 text-xs font-bold text-white transition hover:bg-brand-dark active:scale-95 disabled:opacity-60"
            >
              {profPending ? "جاري الحفظ..." : "حفظ ملفي التعريفي"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
