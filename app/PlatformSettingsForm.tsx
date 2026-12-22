"use client";

import { useActionState } from "react";
import {
  updatePlatformSettingsAction,
  type TeacherActionState,
} from "./actions";

const input =
  "w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25";

const initialState: TeacherActionState = { status: "idle" };

export type PlatformSettingsData = {
  platform_name: string;
  vodafone_cash_number: string;
  instapay_handle: string;
  support_whatsapp: string;
  default_max_devices: number;
  default_lecture_views: number;
  default_lecture_validity_days: number;
};

export default function PlatformSettingsForm({
  settings,
  embedded = false,
}: {
  settings: PlatformSettingsData;
  embedded?: boolean;
}) {
  const [state, action, pending] = useActionState(
    updatePlatformSettingsAction,
    initialState
  );

  const formContent = (
    <form action={action} className="grid gap-3.5 md:grid-cols-2">
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-300">
          اسم المنصة
        </label>
        <input
          name="platform_name"
          required
          defaultValue={settings.platform_name}
          placeholder="Lingua"
          className={input}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-300">
          رقم فودافون كاش
        </label>
        <input
          name="vodafone_cash_number"
          dir="ltr"
          defaultValue={settings.vodafone_cash_number}
          placeholder="010XXXXXXXX"
          className={input}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-300">
          حساب إنستاباي (InstaPay)
        </label>
        <input
          name="instapay_handle"
          dir="ltr"
          defaultValue={settings.instapay_handle}
          placeholder="name@instapay"
          className={input}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-300">
          رقم واتساب الدعم الفني
        </label>
        <input
          name="support_whatsapp"
          dir="ltr"
          defaultValue={settings.support_whatsapp}
          placeholder="2010XXXXXXXX"
          className={input}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3 md:col-span-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-300">
            سقف الأجهزة (1 - 10)
          </label>
          <input
            name="default_max_devices"
            type="number"
            min={1}
            max={10}
            required
            defaultValue={settings.default_max_devices}
            className={input}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-300">
            مشاهدات المحاضرة (1 - 100)
          </label>
          <input
            name="default_lecture_views"
            type="number"
            min={1}
            max={100}
            required
            defaultValue={settings.default_lecture_views}
            className={input}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-300">
            الصلاحية بالأيام (1 - 365)
          </label>
          <input
            name="default_lecture_validity_days"
            type="number"
            min={1}
            max={365}
            required
            defaultValue={settings.default_lecture_validity_days}
            className={input}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3 md:col-span-2">
        {state.status !== "idle" && state.message ? (
          <p
            className={`text-xs font-semibold ${
              state.status === "success" ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {state.message}
          </p>
        ) : (
          <span className="text-xs text-slate-400">
            التغييرات تُطبّق فوراً على شاشات الطلاب والمنصة.
          </span>
        )}
        <button
          type="submit"
          disabled={pending}
          className="btn-shine shrink-0 rounded-xl bg-[#F43F5E] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#E11D48] active:scale-95 disabled:opacity-60"
        >
          {pending ? "جاري الحفظ..." : "حفظ إعدادات المنصة"}
        </button>
      </div>
    </form>
  );

  if (embedded) return formContent;

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-6 text-white backdrop-blur-xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">إعدادات المنصة العامة</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            تتحكم في بيانات الدفع اليدوي والدعم الفني والقيود الافتراضية للأجهزة والمحاضرات.
          </p>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
          إعدادات الأدمن
        </span>
      </div>
      {formContent}
    </section>
  );
}
