"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatCairoDateTime } from "@/lib/datetime";
import {
  getHomeworkSignedUrlAction,
  reviewHomeworkAction,
} from "./actions";

const input =
  "w-full rounded-xl border border-white/10 bg-[#121520] px-3 py-2 text-sm text-white placeholder:text-gray-400 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

export type HomeworkSubmissionItem = {
  id: string;
  lesson_id: string;
  lesson_title: string;
  course_title: string;
  student_name: string;
  student_code: string | null;
  file_name: string | null;
  notes: string | null;
  status: "submitted" | "approved" | "needs_revision";
  grade: number | null;
  teacher_feedback: string | null;
  created_at: string;
  reviewed_at: string | null;
};

const STATUS_META: Record<
  HomeworkSubmissionItem["status"],
  { label: string; cls: string }
> = {
  submitted: {
    label: "بانتظار المراجعة",
    cls: "bg-amber-500/20 text-amber-300",
  },
  approved: {
    label: "مقبول ✓",
    cls: "bg-emerald-500/20 text-emerald-300",
  },
  needs_revision: {
    label: "مطلوب تعديل",
    cls: "bg-rose-500/20 text-rose-300",
  },
};

export default function HomeworkReviewPanel({
  submissions,
}: {
  submissions: HomeworkSubmissionItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState<
    "all" | "submitted" | "approved" | "needs_revision"
  >("submitted");
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [grades, setGrades] = useState<Record<string, string>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({});

  const counts = useMemo(
    () => ({
      all: submissions.length,
      submitted: submissions.filter((s) => s.status === "submitted").length,
      approved: submissions.filter((s) => s.status === "approved").length,
      needs_revision: submissions.filter((s) => s.status === "needs_revision")
        .length,
    }),
    [submissions]
  );

  const filtered = useMemo(
    () =>
      filter === "all"
        ? submissions
        : submissions.filter((s) => s.status === filter),
    [submissions, filter]
  );

  function handleOpenFile(submissionId: string) {
    setMsg(null);
    startTransition(async () => {
      const res = await getHomeworkSignedUrlAction(submissionId);
      if (!res.ok || !res.url) {
        setMsg({
          type: "error",
          text: res.error ?? "تعذر فتح ملف الواجب.",
        });
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    });
  }

  function handleReview(
    item: HomeworkSubmissionItem,
    status: "approved" | "needs_revision"
  ) {
    const rawGrade =
      grades[item.id] !== undefined
        ? grades[item.id]
        : item.grade !== null
        ? String(item.grade)
        : "";
    const parsedGrade = rawGrade.trim() === "" ? null : Number(rawGrade);
    const fb =
      feedbacks[item.id] !== undefined
        ? feedbacks[item.id]
        : item.teacher_feedback ?? "";

    setMsg(null);
    startTransition(async () => {
      const res = await reviewHomeworkAction({
        submission_id: item.id,
        status,
        grade: parsedGrade,
        feedback: fb || null,
      });

      if (!res.ok) {
        setMsg({
          type: "error",
          text: res.error ?? "تعذر حفظ المراجعة.",
        });
        return;
      }
      setMsg({
        type: "success",
        text:
          status === "approved"
            ? `تم قبول واجب ${item.student_name} بنجاح ✓`
            : `تم إرسال طلب تعديل لـ ${item.student_name} ✓`,
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6 text-white">
      <section className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-6 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">مراجعة واجبات الطلاب</h1>
            <p className="mt-0.5 text-xs text-gray-400">
              افتح ملف الحل عبر رابط مؤقت آمن (300 ثانية) واعتمد القبول أو طلب التعديل مع الدرجة والملاحظة.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "submitted", label: `بانتظار المراجعة (${counts.submitted})` },
                { key: "approved", label: `مقبول (${counts.approved})` },
                {
                  key: "needs_revision",
                  label: `مطلوب تعديل (${counts.needs_revision})`,
                },
                { key: "all", label: `الكل (${counts.all})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  filter === tab.key
                    ? "bg-brand text-white"
                    : "bg-white/10 text-gray-300 hover:bg-white/20"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {msg && (
          <p
            className={`mt-4 rounded-xl px-4 py-2 text-xs font-semibold ${
              msg.type === "success"
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-rose-500/15 text-rose-300"
            }`}
          >
            {msg.text}
          </p>
        )}

        <div className="mt-5 space-y-4">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-xs text-gray-400">
              لا توجد تسليمات واجبات في هذا التصنيف حالياً.
            </p>
          ) : (
            filtered.map((item) => {
              const meta = STATUS_META[item.status];
              return (
                <div
                  key={item.id}
                  className="space-y-3 rounded-2xl border border-white/10 bg-[#1e2235] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          {item.student_name}
                        </span>
                        {item.student_code && (
                          <span
                            dir="ltr"
                            className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[11px] text-gray-200"
                          >
                            {item.student_code}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-gray-300">
                        {item.course_title} — <b>{item.lesson_title}</b>
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-400">
                        وقت التسليم: {formatCairoDateTime(item.created_at)}
                        {item.file_name ? ` · الملف: ${item.file_name}` : ""}
                      </p>
                      {item.notes && (
                        <p className="mt-1.5 rounded-lg bg-[#141826] px-3 py-1.5 text-xs text-gray-200">
                          ملاحظة الطالب: {item.notes}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleOpenFile(item.id)}
                      className="rounded-full bg-indigo-500/20 px-4 py-1.5 text-xs font-bold text-indigo-300 transition hover:bg-indigo-500/30 disabled:opacity-50"
                    >
                      فتح ملف الحل (رابط آمن 300s) ↗
                    </button>
                  </div>

                  <div className="grid gap-2 border-t border-white/10 pt-3 md:grid-cols-[120px_1fr_auto_auto]">
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      placeholder="الدرجة"
                      value={
                        grades[item.id] ??
                        (item.grade !== null ? String(item.grade) : "")
                      }
                      onChange={(e) =>
                        setGrades((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      className={input}
                    />
                    <input
                      type="text"
                      placeholder="ملاحظة المدرس للطالب (اختياري)"
                      value={
                        feedbacks[item.id] ?? item.teacher_feedback ?? ""
                      }
                      onChange={(e) =>
                        setFeedbacks((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      className={input}
                    />
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleReview(item, "approved")}
                      className="rounded-full bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
                    >
                      قبول ✓
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleReview(item, "needs_revision")}
                      className="rounded-full bg-rose-500/20 px-4 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/30 disabled:opacity-50"
                    >
                      طلب تعديل ✎
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
