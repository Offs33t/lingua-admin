"use client";

import { useActionState } from "react";
import {
  updatePlatformSettingsAction,
  type TeacherActionState,
} from "./actions";

const input =
  "w-full rounded-xl border border-white/10 bg-[#121520] px-3 py-2 text-sm text-white placeholder:text-gray-400 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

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
}: {
  settings: PlatformSettingsData;
}) {
  const [state, action, pending] = useActionState(
    updatePlatformSettingsAction,
    initialState
  );

  return (
    <section className="rounded-3xl border border-white/10 bg-[#161926]/95 p-6 text-white shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">إعدادات المنصة العامة</h2>
          <p className="mt-0.5 text-xs text-gray-400">
            تتحكم في بيانات الدفع اليدوي والدعم الفني والقيود الافتراضية للأجهزة والمحاضرات.
          </p>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
          إعدادات الأدمن
        </span>
      </div>

      <form action={action} className="mt-5 grid gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-300">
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
          <label className="mb-1 block text-xs font-semibold text-gray-300">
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
          <label className="mb-1 block text-xs font-semibold text-gray-300">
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
          <label className="mb-1 block text-xs font-semibold text-gray-300">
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
            <label className="mb-1 block text-xs font-semibold text-gray-300">
              سقف الأجهزة الافتراضي (1 - 10)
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
            <label className="mb-1 block text-xs font-semibold text-gray-300">
              عدد مشاهدات المحاضرة الافتراضي (1 - 100)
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
            <label className="mb-1 block text-xs font-semibold text-gray-300">
              صلاحية المحاضرة الافتراضية بالأيام (1 - 365)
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

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 md:col-span-2">
          {state.status !== "idle" && state.message ? (
            <p
              className={`text-xs font-semibold ${
                state.status === "success"
                  ? "text-emerald-300"
                  : "text-rose-300"
              }`}
            >
              {state.message}
            </p>
          ) : (
            <span className="text-xs text-gray-400">
              التغييرات تُطبّق فوراً على شاشات الطلاب والمنصة.
            </span>
          )}
          <button
            type="submit"
            disabled={pending}
            className="btn-shine shrink-0 rounded-full bg-brand px-6 py-2 text-xs font-bold text-white transition hover:bg-brand-dark active:scale-95 disabled:opacity-60"
          >
            {pending ? "جاري الحفظ..." : "حفظ إعدادات المنصة"}
          </button>
        </div>
      </form>
    </section>
  );
}
