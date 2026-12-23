"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Trash2 } from "lucide-react";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import { formatCairoDateTime } from "@/lib/datetime";
import {
  deleteHomeworkSubmissionAction,
  getHomeworkSignedUrlAction,
  reopenHomeworkSubmissionAction,
  reviewHomeworkAction,
} from "./actions";

const input =
  "w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25";

export type HomeworkSubmissionItem = {
  id: string;
  course_id: string;
  lesson_id: string;
  lesson_item_id: string | null;
  homework_title: string;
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
  const [courseFilter, setCourseFilter] = useState("");
  const [lessonFilter, setLessonFilter] = useState("");
  const [homeworkFilter, setHomeworkFilter] = useState("");
  const [deleteTarget, setDeleteTarget] =
    useState<HomeworkSubmissionItem | null>(null);
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [grades, setGrades] = useState<Record<string, string>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({});

  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of submissions) {
      if (s.course_id) map.set(s.course_id, s.course_title);
    }
    return Array.from(map.entries());
  }, [submissions]);

  const lessonOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of submissions) {
      if (!courseFilter || s.course_id === courseFilter) {
        map.set(s.lesson_id, s.lesson_title);
      }
    }
    return Array.from(map.entries());
  }, [submissions, courseFilter]);

  const homeworkOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of submissions) {
      if (
        (!courseFilter || s.course_id === courseFilter) &&
        (!lessonFilter || s.lesson_id === lessonFilter)
      ) {
        set.add(s.homework_title);
      }
    }
    return Array.from(set);
  }, [submissions, courseFilter, lessonFilter]);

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
      submissions.filter((s) => {
        if (filter !== "all" && s.status !== filter) return false;
        if (courseFilter && s.course_id !== courseFilter) return false;
        if (lessonFilter && s.lesson_id !== lessonFilter) return false;
        if (homeworkFilter && s.homework_title !== homeworkFilter) return false;
        return true;
      }),
    [submissions, filter, courseFilter, lessonFilter, homeworkFilter]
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

  function handleReopen(item: HomeworkSubmissionItem) {
    setMsg(null);
    startTransition(async () => {
      const res = await reopenHomeworkSubmissionAction(item.id);
      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر إعادة فتح التسليم." });
        return;
      }
      setMsg({ type: "success", text: "تمت إعادة فتح التسليم للمراجعة ✓" });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6 text-white">
      <section className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-6 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">تصفية ومراجعة التسليمات</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              افتح ملف الحل عبر رابط مؤقت آمن (300 ثانية) واعتمد القبول أو طلب التعديل أو أعد فتح التسليم.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                {
                  key: "submitted",
                  label: `بانتظار المراجعة (${counts.submitted})`,
                },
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
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  filter === tab.key
                    ? "bg-[#F43F5E] text-white"
                    : "border border-white/[0.08] bg-[#090A0F]/80 text-slate-300 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Course / Lesson / Specific Homework Filters */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setLessonFilter("");
              setHomeworkFilter("");
            }}
            className={input}
          >
            <option value="">كل الكورسات</option>
            {courseOptions.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>

          <select
            value={lessonFilter}
            onChange={(e) => {
              setLessonFilter(e.target.value);
              setHomeworkFilter("");
            }}
            className={input}
          >
            <option value="">كل الحصص</option>
            {lessonOptions.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>

          <select
            value={homeworkFilter}
            onChange={(e) => setHomeworkFilter(e.target.value)}
            className={input}
          >
            <option value="">كل الواجبات</option>
            {homeworkOptions.map((hw) => (
              <option key={hw} value={hw}>
                {hw}
              </option>
            ))}
          </select>
        </div>

        {msg && (
          <p
            className={`mt-4 rounded-xl border px-4 py-2 text-xs font-semibold ${
              msg.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                : "border-rose-500/30 bg-rose-500/15 text-rose-300"
            }`}
          >
            {msg.text}
          </p>
        )}

        <div className="mt-5 space-y-4">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              لا توجد تسليمات واجبات مطابقة للتصفية الحالية.
            </p>
          ) : (
            filtered.map((item) => {
              const meta = STATUS_META[item.status];
              return (
                <div
                  key={item.id}
                  className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#090A0F]/80 p-4"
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
                            className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                          >
                            {item.student_code}
                          </span>
                        )}
                        <span
                          className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                        <span className="rounded-md bg-[#F43F5E]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#F43F5E]">
                          {item.homework_title}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300">
                        {item.course_title} — <b>{item.lesson_title}</b>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        وقت التسليم: {formatCairoDateTime(item.created_at)}
                        {item.file_name ? ` · الملف: ${item.file_name}` : ""}
                      </p>
                      {item.notes && (
                        <p className="mt-1.5 rounded-lg bg-[#11131C] px-3 py-1.5 text-xs text-slate-200">
                          ملاحظة الطالب: {item.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleOpenFile(item.id)}
                        className="rounded-xl bg-indigo-500/20 px-3.5 py-1.5 text-xs font-bold text-indigo-300 transition hover:bg-indigo-500/30 disabled:opacity-50"
                      >
                        فتح ملف الحل (300s) ↗
                      </button>
                      {item.status !== "submitted" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleReopen(item)}
                          title="إعادة فتح التسليم للمراجعة"
                          className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-white/10"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          إعادة فتح
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setDeleteTarget(item)}
                        title="حذف تسليم"
                        className="flex items-center gap-1 rounded-xl bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        حذف
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 border-t border-white/[0.08] pt-3 md:grid-cols-[120px_1fr_auto_auto]">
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
                      value={feedbacks[item.id] ?? item.teacher_feedback ?? ""}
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
                      className="rounded-xl bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
                    >
                      قبول ✓
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleReview(item, "needs_revision")}
                      className="rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/30 disabled:opacity-50"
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف تسليم الواجب"
        message={`هل أنت متأكد من حذف تسليم "${deleteTarget?.student_name ?? ""}" لواجب "${deleteTarget?.homework_title ?? ""}"؟`}
        confirmLabel="حذف التسليم"
        loading={isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const id = deleteTarget.id;
          setDeleteTarget(null);
          startTransition(async () => {
            const res = await deleteHomeworkSubmissionAction(id);
            if (res.ok) {
              setMsg({ type: "success", text: "تم حذف التسليم ✓" });
              router.refresh();
            } else {
              setMsg({ type: "error", text: res.error ?? "تعذر الحذف." });
            }
          });
        }}
      />
    </div>
  );
}
