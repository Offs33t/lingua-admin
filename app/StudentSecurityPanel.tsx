"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import ConfirmDialog from "./components/ConfirmDialog";
import {
  getStudentWhatsappReportAction,
  grantLessonExtensionAction,
  resetStudentDevicesAction,
  revokeStudentDeviceAction,
  searchStudentsAction,
  toggleLessonOverrideAction,
  updateStudentSecurityAction,
  type SearchedStudent,
  type StudentWhatsappReport,
} from "./student-security-actions";

function formatEgyptWhatsappNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0020")) digits = digits.slice(2);
  if (digits.startsWith("01") && digits.length === 11) {
    digits = `2${digits}`;
  } else if (digits.startsWith("1") && digits.length === 10) {
    digits = `20${digits}`;
  }
  return digits.length >= 11 ? digits : null;
}

function buildWhatsappMessage(report: StudentWhatsappReport): string {
  const quizLine = report.latest_quiz
    ? `📝 آخر امتحان (${report.latest_quiz.title}): ${report.latest_quiz.score}/${report.latest_quiz.max_score || 100} (${report.latest_quiz.percentage}%) — ${report.latest_quiz.passed ? "ناجح ✓" : "يحتاج مراجعة"}`
    : "📝 الامتحانات: لم يؤدِ امتحانات بعد";

  const hwLine =
    report.homework.total > 0
      ? `📚 الواجبات: ${report.homework.approved} مقبول · ${report.homework.submitted} قيد المراجعة · ${report.homework.needs_revision} يحتاج تعديل (الإجمالي: ${report.homework.total})`
      : "📚 الواجبات: لا توجد واجبات مسلّمة حتى الآن";

  return [
    `السلام عليكم ورحمة الله وبركاته، ولي أمر الطالب/ة *${report.full_name}* 🌷`,
    `إليكم ملخص المتابعة الأكاديمية من منصة *Lingua*:`,
    "",
    `🎓 المحاضرات المكتملة: *${report.completed_lessons}* محاضرة`,
    quizLine,
    hwLine,
    "",
    `🔗 لمتابعة التقرير التفصيلي عبر بوابة ولي الأمر:`,
    report.parent_portal_url,
    "",
    `مع أطيب التمنيات بالتفوق والنجاح الدائم 🌟`,
  ].join("\n");
}

const input =
  "w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25";

export type LessonOption = {
  id: string;
  title: string;
  course_title: string;
};

export default function StudentSecurityPanel({
  lessons,
}: {
  lessons: LessonOption[];
}) {
  const [query, setQuery] = useState("");
  const [students, setStudents] = useState<SearchedStudent[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Per-student editable local state
  const [selectedLessonByStudent, setSelectedLessonByStudent] = useState<
    Record<string, string>
  >({});
  const [extraViewsByStudent, setExtraViewsByStudent] = useState<
    Record<string, string>
  >({});
  const [extendDaysByStudent, setExtendDaysByStudent] = useState<
    Record<string, string>
  >({});
  const [overrideReasonByStudent, setOverrideReasonByStudent] = useState<
    Record<string, string>
  >({});
  const [maxDevicesByStudent, setMaxDevicesByStudent] = useState<
    Record<string, number>
  >({});
  const [banReasonByStudent, setBanReasonByStudent] = useState<
    Record<string, string>
  >({});

  // WhatsApp Parent Report preview modal state
  const [waPreview, setWaPreview] = useState<{
    studentName: string;
    parentPhone: string | null;
    message: string;
  } | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);
  const [resetTarget, setResetTarget] = useState<SearchedStudent | null>(null);

  function handleOpenWhatsappReport(student: SearchedStudent) {
    setFeedback(null);
    setCopiedReport(false);
    startTransition(async () => {
      const res = await getStudentWhatsappReportAction(student.id);
      if (!res.ok || !res.report) {
        setFeedback({
          type: "error",
          text: res.error ?? "تعذر تجهيز تقرير ولي الأمر.",
        });
        return;
      }
      setWaPreview({
        studentName: res.report.full_name,
        parentPhone: res.report.parent_phone ?? student.parent_phone ?? null,
        message: buildWhatsappMessage(res.report),
      });
    });
  }

  async function handleCopyReport() {
    if (!waPreview) return;
    try {
      await navigator.clipboard.writeText(waPreview.message);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2500);
    } catch {
      setFeedback({ type: "error", text: "تعذر النسخ تلقائياً، انسخ النص يدوياً." });
    }
  }

  function runSearch(q = query) {
    setFeedback(null);
    startTransition(async () => {
      const res = await searchStudentsAction(q);
      setHasSearched(true);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "تعذر البحث." });
        return;
      }
      const list = res.students ?? [];
      setStudents(list);
      const nextMax: Record<string, number> = {};
      const nextBan: Record<string, string> = {};
      for (const s of list) {
        nextMax[s.id] = s.max_devices ?? 2;
        nextBan[s.id] = s.ban_reason ?? "";
      }
      setMaxDevicesByStudent(nextMax);
      setBanReasonByStudent(nextBan);
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    runSearch(query);
  }

  function handleRevokeDevice(deviceId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await revokeStudentDeviceAction(deviceId);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "تعذر إزالة الجهاز." });
        return;
      }
      setFeedback({ type: "success", text: "تم إزالة الجهاز بنجاح ✓" });
      runSearch(query);
    });
  }

  function handleResetDevices(student: SearchedStudent) {
    setResetTarget(student);
  }

  function confirmResetDevices() {
    if (!resetTarget) return;
    const student = resetTarget;
    setResetTarget(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await resetStudentDevicesAction(student.id);
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error ?? "تعذر تصفير الأجهزة.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: `تم تصفير أجهزة ${student.full_name} بنجاح ✓`,
      });
      runSearch(query);
    });
  }

  function handleUpdateSecurity(student: SearchedStudent, nextBanned: boolean) {
    setFeedback(null);
    const maxDev = maxDevicesByStudent[student.id] ?? student.max_devices ?? 2;
    const reason = banReasonByStudent[student.id] ?? "";
    startTransition(async () => {
      const res = await updateStudentSecurityAction({
        user_id: student.id,
        max_devices: maxDev,
        is_banned: nextBanned,
        ban_reason: nextBanned ? reason : null,
      });
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error ?? "تعذر تحديث إعدادات الأمان.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: nextBanned
          ? `تم حظر حساب ${student.full_name} ✓`
          : `تم تحديث أمان ${student.full_name} بنجاح ✓`,
      });
      runSearch(query);
    });
  }

  function handleGrantExtension(studentId: string) {
    const lessonId =
      selectedLessonByStudent[studentId] || lessons[0]?.id || "";
    if (!lessonId) {
      setFeedback({ type: "error", text: "اختر محاضرة أولاً." });
      return;
    }
    const extraViews = Number(extraViewsByStudent[studentId] || 0);
    const extendDays = Number(extendDaysByStudent[studentId] || 0);
    setFeedback(null);
    startTransition(async () => {
      const res = await grantLessonExtensionAction({
        user_id: studentId,
        lesson_id: lessonId,
        extra_views: extraViews,
        extend_days: extendDays,
      });
      if (!res.ok) {
        setFeedback({ type: "error", text: res.error ?? "تعذر منح التمديد." });
        return;
      }
      setFeedback({
        type: "success",
        text: res.message ?? "تم منح التمديد بنجاح ✓",
      });
      setExtraViewsByStudent((prev) => ({ ...prev, [studentId]: "" }));
      setExtendDaysByStudent((prev) => ({ ...prev, [studentId]: "" }));
    });
  }

  function handleToggleOverride(
    studentId: string,
    lessonId: string,
    unlock: boolean
  ) {
    if (!lessonId) {
      setFeedback({ type: "error", text: "اختر محاضرة أولاً." });
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleLessonOverrideAction({
        user_id: studentId,
        lesson_id: lessonId,
        unlock,
        reason: unlock ? overrideReasonByStudent[studentId] || null : null,
      });
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: res.error ?? "تعذر تنفيذ الفتح الاستثنائي.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: res.message ?? "تم التحديث بنجاح ✓",
      });
      runSearch(query);
    });
  }

  return (
    <section className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-5 text-white backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">
            أمان الطلاب والأجهزة وتمديد المشاهدات والفتح الاستثنائي
          </h2>
          <p className="mt-0.5 text-xs text-gray-400">
            ابحث عن الطالب بالاسم أو الإيميل أو رقم الهاتف أو الكود لإدارة أجهزته أو منحه مشاهدات/تمديد أو فتح محاضرة استثنائياً.
          </p>
        </div>
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث بالاسم / الإيميل / الموبايل / كود الطالب (اتركه فارغاً لعرض أحدث 20 طالب)"
          className={`${input} flex-1`}
        />
        <button
          type="submit"
          disabled={isPending}
          className="btn-shine shrink-0 rounded-full bg-brand px-6 py-2 text-xs font-bold text-white transition hover:bg-brand-dark active:scale-95 disabled:opacity-60"
        >
          {isPending ? "جاري البحث..." : "بحث عن طالب"}
        </button>
      </form>

      {feedback && (
        <p
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            feedback.type === "success"
              ? "bg-emerald-500/15 text-emerald-300"
              : "bg-rose-500/15 text-rose-300"
          }`}
        >
          {feedback.text}
        </p>
      )}

      {hasSearched && students.length === 0 && (
        <p className="text-center text-xs text-gray-400">
          لا توجد نتائج مطابقة لبحثك.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {students.map((s) => {
          const activeDevices = (s.devices ?? []).filter((d) => !d.is_revoked);
          const chosenLesson =
            selectedLessonByStudent[s.id] ?? lessons[0]?.id ?? "";

          return (
            <div
              key={s.id}
              className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#090A0F]/80 p-4"
            >
              {/* Student Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-white">
                      {s.full_name}
                    </h3>
                    {s.student_code && (
                      <span
                        dir="ltr"
                        className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-mono text-gray-200"
                      >
                        {s.student_code}
                      </span>
                    )}
                    {s.is_banned ? (
                      <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
                        محظور
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                        نشط
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-gray-400">
                    <span dir="ltr">{s.email ?? "—"}</span>
                    {s.phone ? ` · هاتف: ${s.phone}` : ""}
                    {s.parent_phone ? ` · ولي الأمر: ${s.parent_phone}` : ""}
                    {` · تصفير سابق: ${s.device_resets_count}`}
                  </p>
                  {s.is_banned && s.ban_reason && (
                    <p className="mt-1 text-xs text-rose-300">
                      سبب الحظر: {s.ban_reason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleOpenWhatsappReport(s)}
                    className="rounded-full bg-emerald-500/20 px-3.5 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/30 disabled:opacity-50"
                  >
                    تقرير واتساب لولي الأمر
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleResetDevices(s)}
                    className="rounded-full bg-amber-500/20 px-3.5 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/30 disabled:opacity-50"
                  >
                    تصفير كل الأجهزة ({activeDevices.length}/{s.max_devices})
                  </button>
                </div>
              </div>

              {/* Active Devices */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-gray-300">
                  الأجهزة المسجّلة ({(s.devices ?? []).length})
                </p>
                {(s.devices ?? []).length === 0 ? (
                  <p className="text-xs text-gray-400">
                    لا توجد أجهزة مسجّلة لهذا الطالب حالياً.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {s.devices.map((d) => (
                      <li
                        key={d.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141826] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-white">
                            {d.device_label}
                          </span>
                          <span className="ms-2 text-gray-400">
                            {d.os_family || "—"} · {d.device_type || "—"}
                          </span>
                          {d.is_revoked && (
                            <span className="ms-2 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-gray-400">
                              ملغي
                            </span>
                          )}
                        </div>
                        {!d.is_revoked && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleRevokeDevice(d.id)}
                            className="rounded-full bg-rose-500/20 px-3 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/30"
                          >
                            إزالة الجهاز
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Security Limit & Ban Controls */}
              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#11131C]/80 p-3.5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      سقف الأجهزة (1-5)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={maxDevicesByStudent[s.id] ?? s.max_devices ?? 2}
                      onChange={(e) =>
                        setMaxDevicesByStudent((prev) => ({
                          ...prev,
                          [s.id]: Number(e.target.value),
                        }))
                      }
                      className={input}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      سبب الحظر (في حالة الحظر)
                    </label>
                    <input
                      type="text"
                      value={banReasonByStudent[s.id] ?? ""}
                      onChange={(e) =>
                        setBanReasonByStudent((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      placeholder="اختياري — مثلاً: مشاركة الحساب"
                      className={input}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleUpdateSecurity(s, s.is_banned)}
                    className="rounded-xl bg-[#F43F5E]/20 px-4 py-2 text-xs font-bold text-[#F43F5E] transition hover:bg-[#F43F5E]/30"
                  >
                    حفظ السقف
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleUpdateSecurity(s, !s.is_banned)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      s.is_banned
                        ? "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                        : "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                    }`}
                  >
                    {s.is_banned ? "فك الحظر" : "حظر الحساب"}
                  </button>
                </div>
              </div>

              {/* Lesson Extension & Exceptional Override */}
              {lessons.length > 0 && (
                <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#11131C]/80 p-3.5">
                  <p className="text-xs font-bold text-slate-200">
                    تمديد مشاهدات/صلاحية أو فتح استثنائي لمحاضرة
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <select
                      value={chosenLesson}
                      onChange={(e) =>
                        setSelectedLessonByStudent((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      className={`${input} sm:col-span-2`}
                    >
                      {lessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.course_title} — {l.title}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={extraViewsByStudent[s.id] ?? ""}
                      onChange={(e) =>
                        setExtraViewsByStudent((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      placeholder="مشاهدات إضافية (0-50)"
                      className={input}
                    />
                    <input
                      type="number"
                      min={0}
                      max={365}
                      value={extendDaysByStudent[s.id] ?? ""}
                      onChange={(e) =>
                        setExtendDaysByStudent((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      placeholder="أيام تمديد (0-365)"
                      className={input}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleGrantExtension(s.id)}
                      className="rounded-full bg-emerald-500/20 px-4 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30"
                    >
                      منح مشاهدات / تمديد أيام
                    </button>

                    <input
                      type="text"
                      value={overrideReasonByStudent[s.id] ?? ""}
                      onChange={(e) =>
                        setOverrideReasonByStudent((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      placeholder="سبب الفتح الاستثنائي (اختياري)"
                      className={`${input} max-w-xs flex-1`}
                    />

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        handleToggleOverride(s.id, chosenLesson, true)
                      }
                      className="rounded-full bg-indigo-500/20 px-4 py-1.5 text-xs font-bold text-indigo-300 hover:bg-indigo-500/30"
                    >
                      فتح استثنائي ✓
                    </button>
                  </div>

                  {(s.overrides ?? []).length > 0 && (
                    <div className="border-t border-white/10 pt-2">
                      <p className="mb-1.5 text-[11px] font-semibold text-indigo-300">
                        المحاضرات المفتوحة استثنائياً ({s.overrides.length}):
                      </p>
                      <ul className="flex flex-wrap gap-2">
                        {s.overrides.map((ov) => (
                          <li
                            key={ov.lesson_id}
                            className="flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/15 px-3 py-1 text-[11px]"
                          >
                            <span>
                              {ov.lesson_title}
                              {ov.reason ? ` (${ov.reason})` : ""}
                            </span>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                handleToggleOverride(s.id, ov.lesson_id, false)
                              }
                              className="font-bold text-rose-300 hover:text-rose-200"
                            >
                              إلغاء ✕
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {waPreview &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setWaPreview(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131C] p-6 text-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
                <div>
                  <h3 className="text-base font-bold text-white">
                    تقرير واتساب لولي أمر: {waPreview.studentName}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {waPreview.parentPhone ? (
                      <>
                        رقم ولي الأمر:{" "}
                        <span dir="ltr" className="font-mono text-emerald-300">
                          {waPreview.parentPhone}
                        </span>
                      </>
                    ) : (
                      <span className="text-amber-300">
                        لا يوجد رقم مسجّل لولي الأمر — يمكنك نسخ التقرير وإرساله يدوياً.
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWaPreview(null)}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10"
                >
                  إغلاق ✕
                </button>
              </div>

              <textarea
                rows={10}
                value={waPreview.message}
                onChange={(e) =>
                  setWaPreview((prev) =>
                    prev ? { ...prev, message: e.target.value } : null
                  )
                }
                className={input}
              />

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.06] px-4 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10"
                >
                  {copiedReport ? "تم النسخ ✓" : "نسخ التقرير"}
                </button>
                {(() => {
                  const egyptPhone = formatEgyptWhatsappNumber(
                    waPreview.parentPhone
                  );
                  const waHref = egyptPhone
                    ? `https://wa.me/${egyptPhone}?text=${encodeURIComponent(
                        waPreview.message
                      )}`
                    : null;
                  return waHref ? (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-bold text-white transition hover:bg-emerald-600"
                    >
                      إرسال عبر واتساب ↗
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="cursor-not-allowed rounded-xl bg-emerald-500/20 px-5 py-2 text-xs font-bold text-emerald-300/50"
                    >
                      إرسال عبر واتساب ↗
                    </button>
                  );
                })()}
              </div>
            </div>
          </div>,
          document.body
        )}

      <ConfirmDialog
        open={Boolean(resetTarget)}
        title="تصفير أجهزة الطالب"
        message={`هل تريد تصفير جميع الأجهزة المسجّلة للطالب "${resetTarget?.full_name ?? ""}"؟`}
        confirmLabel="تصفير الأجهزة"
        loading={isPending}
        onCancel={() => setResetTarget(null)}
        onConfirm={confirmResetDevices}
      />
    </section>
  );
}
