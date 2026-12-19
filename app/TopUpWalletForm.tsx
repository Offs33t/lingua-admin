"use client";

import { useActionState } from "react";
import {
  topUpWalletByEmailWithState,
  type TeacherActionState,
} from "./actions";

const input =
  "w-full rounded-xl border border-white/10 bg-[#121520] px-3 py-2 text-sm text-white placeholder:text-gray-400 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

const initialState: TeacherActionState = { status: "idle" };

export default function TopUpWalletForm() {
  const [state, formAction, isPending] = useActionState(
    topUpWalletByEmailWithState,
    initialState
  );

  return (
    <form action={formAction} className="mt-4 space-y-3">
      <div className="grid gap-3 md:grid-cols-[1fr_180px_auto]">
        <input
          name="email"
          type="email"
          required
          dir="ltr"
          placeholder="student@example.com"
          className={input}
        />
        <input
          name="amount"
          type="number"
          step="0.01"
          min="1"
          max="1000000"
          required
          placeholder="المبلغ (ج.م)"
          className={input}
        />
        <button
          type="submit"
          disabled={isPending}
          className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark active:scale-95 disabled:opacity-60"
        >
          {isPending ? "جاري الإضافة..." : "إضافة رصيد"}
        </button>
      </div>

      {state.status !== "idle" && state.message && (
        <p
          className={`text-xs font-semibold ${
            state.status === "success" ? "text-emerald-300" : "text-rose-400"
          }`}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
