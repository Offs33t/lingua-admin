"use client";

import { useActionState } from "react";
import {
  manageTeacherAction,
  processPayoutAction,
  type TeacherActionState,
} from "./actions";

const input =
  "w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25";

const initialState: TeacherActionState = { status: "idle" };

export type StaffMember = {
  id: string;
  full_name: string;
  role: string;
  specialty: string | null;
  commission_rate: number;
  course_count: number;
  gross_sales: number;
  platform_fee: number;
  teacher_net: number;
};

export type PendingPayout = {
  id: string;
  teacher_name: string;
  amount: number;
  method: string;
  destination: string;
  created_at: string;
};

export default function AdminTeachersPanel({
  teachers,
  pendingPayouts,
  totalPlatformRevenue,
}: {
  teachers: StaffMember[];
  pendingPayouts: PendingPayout[];
  totalPlatformRevenue: number;
}) {
  const [state, action, pending] = useActionState(manageTeacherAction, initialState);

  return (
    <section className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-5 text-white backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">إدارة المدرسين وتقسيم الأرباح</h2>
          <p className="mt-0.5 text-xs text-gray-400">
            أضف مدرسين جدد بالبريد الإلكتروني وحدد نسبة عمولة المنصة (مثلاً 20% شراكة أو 0% إيجار ثابت).
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2 text-center">
          <p className="text-[11px] text-emerald-200">إجمالي عمولة المنصة</p>
          <p className="text-lg font-bold text-emerald-300">{totalPlatformRevenue} ج.م</p>
        </div>
      </div>

      {/* Add / Update Teacher Form */}
      <form
        action={action}
        className="grid gap-3 rounded-2xl border border-white/[0.08] bg-[#090A0F]/70 p-4 md:grid-cols-3"
      >
        <input
          name="email"
          type="email"
          required
          dir="ltr"
          placeholder="إيميل حساب المدرس (مسجّل على المنصة)"
          className={input}
        />
        <input
          name="specialty"
          placeholder="المادة / التخصص (مثلاً: رياضيات)"
          className={input}
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            name="commission_rate"
            type="number"
            min="0"
            max="100"
            step="1"
            defaultValue="20"
            placeholder="عمولة المنصة %"
            className={input}
          />
          <select name="role" defaultValue="teacher" className={input}>
            <option value="teacher">مدرس (Teacher)</option>
            <option value="admin">أدمن (Admin)</option>
            <option value="student">إرجاع لطالب</option>
          </select>
        </div>
        <div className="flex items-center justify-between gap-3 md:col-span-3">
          {state.status !== "idle" ? (
            <p
              className={`text-xs font-semibold ${
                state.status === "success" ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              {state.message}
            </p>
          ) : (
            <span className="text-xs text-gray-400">
              ملاحظة: يفضّل المدرس ينشئ حساب عادي أولاً ثم ترقّيه من هنا.
            </span>
          )}
          <button
            type="submit"
            disabled={pending}
            className="btn-shine shrink-0 rounded-full bg-brand px-6 py-2 text-xs font-bold text-white transition hover:bg-brand-dark active:scale-95 disabled:opacity-60"
          >
            {pending ? "جاري الحفظ..." : "إضافة / تحديث مدرس"}
          </button>
        </div>
      </form>

      {/* Teachers List */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-gray-200">
          المدرسون المسجلون ({teachers.length})
        </h3>
        <div className="space-y-2">
          {teachers.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#090A0F]/70 px-4 py-3 text-xs"
            >
              <div>
                <p className="font-bold text-white">
                  أ. {t.full_name}{" "}
                  <span className="rounded-full bg-brand/20 px-2 py-0.5 text-[10px] text-brand">
                    {t.role === "admin" ? "Admin" : "Teacher"}
                  </span>
                </p>
                <p className="mt-0.5 text-gray-400">
                  {t.specialty || "عام"} · {t.course_count} كورس · عمولة المنصة:{" "}
                  <b className="text-amber-300">{t.commission_rate}%</b>
                </p>
              </div>
              <div className="flex flex-wrap gap-3 text-right">
                <div>
                  <p className="text-[10px] text-gray-400">مبيعات</p>
                  <p className="font-bold text-white">{t.gross_sales} ج.م</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400">عمولة المنصة</p>
                  <p className="font-bold text-amber-300">{t.platform_fee} ج.م</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400">صافي المدرس</p>
                  <p className="font-bold text-emerald-300">{t.teacher_net} ج.م</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pending Payout Requests */}
      {pendingPayouts.length > 0 && (
        <div className="space-y-2 border-t border-white/10 pt-4">
          <h3 className="text-sm font-bold text-amber-300">
            طلبات سحب أرباح المدرسين ({pendingPayouts.length})
          </h3>
          <ul className="space-y-2">
            {pendingPayouts.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-[#1e2235] px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-white">
                    أ. {p.teacher_name} — {p.amount} ج.م
                  </p>
                  <p className="mt-0.5 text-gray-300">
                    {p.method} · <span dir="ltr">{p.destination}</span>
                  </p>
                </div>
                <div className="flex gap-2">
                  <form action={processPayoutAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="status" value="paid" />
                    <button className="rounded-full bg-emerald-500/20 px-3 py-1.5 font-bold text-emerald-300 transition hover:bg-emerald-500/30">
                      تم التحويل ✓
                    </button>
                  </form>
                  <form action={processPayoutAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="status" value="rejected" />
                    <button className="rounded-full bg-rose-500/20 px-3 py-1.5 font-bold text-rose-300 transition hover:bg-rose-500/30">
                      رفض
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
