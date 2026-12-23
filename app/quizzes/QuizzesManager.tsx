"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Copy } from "lucide-react";
import MathText from "@/app/components/MathText";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import { utcIsoToCairoLocalInput, formatCairoDateTime } from "@/lib/datetime";
import {
  bulkImportQuestionsAction,
  deleteQuestionAction,
  deleteQuizAction,
  duplicateQuestionAction,
  duplicateQuizAction,
  gradeEssayAttemptAction,
  moveQuestionAction,
  upsertQuestionAction,
  upsertQuizAction,
} from "./actions";

const input =
  "w-full rounded-xl border border-white/10 bg-[#121520] px-3 py-2 text-sm text-white placeholder:text-gray-400 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

export type QuizItem = {
  id: string;
  title: string;
  description: string | null;
  quiz_type: "lesson_quiz" | "comprehensive_exam" | "homework_mcq";
  course_id: string | null;
  lesson_id: string | null;
  time_limit_minutes: number;
  pass_score: number;
  max_attempts: number;
  randomize_questions: boolean;
  shuffle_options: boolean;
  show_answers_mode: "immediately" | "after_end" | "never";
  is_published: boolean;
  starts_at: string | null;
  ends_at: string | null;
};

export type QuestionItem = {
  id: string;
  quiz_id: string;
  question_type: "mcq" | "true_false" | "essay";
  question_text: string;
  options: string[];
  correct_index: number;
  points: number;
  explanation: string | null;
  question_image_url: string | null;
  explanation_audio_url: string | null;
  sort_order: number;
};

export type AttemptItem = {
  id: string;
  quiz_id: string;
  user_id: string;
  student_name: string;
  student_code: string | null;
  answers: Record<string, unknown>;
  essay_grades: Record<string, number>;
  score: number;
  max_score: number;
  percentage: number;
  passed: boolean;
  tab_switches: number;
  status: string;
  submitted_at: string;
};

export type CourseRef = { id: string; title: string };
export type LessonRef = { id: string; course_id: string; title: string };

const QUIZ_TYPE_LABELS: Record<QuizItem["quiz_type"], string> = {
  lesson_quiz: "اختبار محاضرة",
  comprehensive_exam: "امتحان شامل",
  homework_mcq: "واجب اختيار من متعدد",
};

const QUESTION_TYPE_LABELS: Record<QuestionItem["question_type"], string> = {
  mcq: "اختيار من متعدد",
  true_false: "صح وخطأ",
  essay: "مقالي",
};

function sanitizeCsvCell(val: unknown): string {
  let s = String(val ?? "");
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export default function QuizzesManager({
  quizzes,
  questions,
  attempts,
  courses,
  lessons,
}: {
  quizzes: QuizItem[];
  questions: QuestionItem[];
  attempts: AttemptItem[];
  courses: CourseRef[];
  lessons: LessonRef[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedQuizId, setSelectedQuizId] = useState<string>(
    quizzes[0]?.id ?? ""
  );
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Quiz form state
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDesc, setQuizDesc] = useState("");
  const [quizType, setQuizType] =
    useState<QuizItem["quiz_type"]>("lesson_quiz");
  const [quizCourseId, setQuizCourseId] = useState(courses[0]?.id ?? "");
  const [quizLessonId, setQuizLessonId] = useState("");
  const [timeLimit, setTimeLimit] = useState(15);
  const [passScore, setPassScore] = useState(60);
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [randomizeQuestions, setRandomizeQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [showAnswersMode, setShowAnswersMode] =
    useState<QuizItem["show_answers_mode"]>("immediately");
  const [isPublished, setIsPublished] = useState(true);
  const [startsAtLocal, setStartsAtLocal] = useState("");
  const [endsAtLocal, setEndsAtLocal] = useState("");

  // Question form state
  const [qType, setQType] = useState<QuestionItem["question_type"]>("mcq");
  const [qText, setQText] = useState("");
  const [qOptions, setQOptions] = useState<string[]>(["", "", "", ""]);
  const [qCorrectIndex, setQCorrectIndex] = useState(0);
  const [qPoints, setQPoints] = useState(1);
  const [qExplanation, setQExplanation] = useState("");
  const [qImageUrl, setQImageUrl] = useState("");
  const [qAudioUrl, setQAudioUrl] = useState("");

  // Bulk import state
  const [importText, setImportText] = useState("");
  const [importFormat, setImportFormat] = useState<"json" | "csv">("json");

  // Essay grading local state: attemptId -> { questionId: score }
  const [essayDrafts, setEssayDrafts] = useState<
    Record<string, Record<string, string>>
  >({});

  // Modal confirm dialog state (replaces window.confirm)
  const [confirmTarget, setConfirmTarget] = useState<
    | { kind: "quiz"; id: string; title: string }
    | { kind: "question"; id: string }
    | null
  >(null);

  const selectedQuiz = useMemo(
    () => quizzes.find((q) => q.id === selectedQuizId) ?? null,
    [quizzes, selectedQuizId]
  );

  const selectedQuestions = useMemo(
    () =>
      questions
        .filter((q) => q.quiz_id === selectedQuizId)
        .sort((a, b) => a.sort_order - b.sort_order),
    [questions, selectedQuizId]
  );

  const selectedAttempts = useMemo(
    () => attempts.filter((a) => a.quiz_id === selectedQuizId),
    [attempts, selectedQuizId]
  );

  const essayQuestions = useMemo(
    () => selectedQuestions.filter((q) => q.question_type === "essay"),
    [selectedQuestions]
  );

  const courseLessons = useMemo(
    () => lessons.filter((l) => l.course_id === quizCourseId),
    [lessons, quizCourseId]
  );

  function loadQuizIntoForm(q: QuizItem) {
    setEditingQuizId(q.id);
    setQuizTitle(q.title);
    setQuizDesc(q.description ?? "");
    setQuizType(q.quiz_type);
    setQuizCourseId(q.course_id ?? courses[0]?.id ?? "");
    setQuizLessonId(q.lesson_id ?? "");
    setTimeLimit(q.time_limit_minutes);
    setPassScore(q.pass_score);
    setMaxAttempts(q.max_attempts);
    setRandomizeQuestions(q.randomize_questions);
    setShuffleOptions(q.shuffle_options);
    setShowAnswersMode(q.show_answers_mode);
    setIsPublished(q.is_published);
    setStartsAtLocal(utcIsoToCairoLocalInput(q.starts_at));
    setEndsAtLocal(utcIsoToCairoLocalInput(q.ends_at));
  }

  function resetQuizForm() {
    setEditingQuizId(null);
    setQuizTitle("");
    setQuizDesc("");
    setQuizType("lesson_quiz");
    setQuizCourseId(courses[0]?.id ?? "");
    setQuizLessonId("");
    setTimeLimit(15);
    setPassScore(60);
    setMaxAttempts(1);
    setRandomizeQuestions(true);
    setShuffleOptions(true);
    setShowAnswersMode("immediately");
    setIsPublished(true);
    setStartsAtLocal("");
    setEndsAtLocal("");
  }

  function handleSaveQuiz(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      const res = await upsertQuizAction({
        id: editingQuizId ?? undefined,
        title: quizTitle,
        description: quizDesc || null,
        quiz_type: quizType,
        course_id: quizCourseId || null,
        lesson_id: quizType === "comprehensive_exam" ? null : quizLessonId || null,
        time_limit_minutes: timeLimit,
        pass_score: passScore,
        max_attempts: maxAttempts,
        randomize_questions: randomizeQuestions,
        shuffle_options: shuffleOptions,
        show_answers_mode: showAnswersMode,
        is_published: isPublished,
        starts_at_local: startsAtLocal || null,
        ends_at_local: endsAtLocal || null,
      });

      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر حفظ الامتحان." });
        return;
      }
      setMsg({
        type: "success",
        text: editingQuizId ? "تم تحديث الامتحان بنجاح ✓" : "تم إنشاء الامتحان بنجاح ✓",
      });
      if (res.id) setSelectedQuizId(res.id);
      resetQuizForm();
      router.refresh();
    });
  }

  function handleDeleteQuiz(id: string, title: string) {
    setConfirmTarget({ kind: "quiz", id, title });
  }

  function handleDuplicateQuiz(id: string) {
    setMsg(null);
    startTransition(async () => {
      const res = await duplicateQuizAction(id);
      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر تكرار الامتحان." });
        return;
      }
      setMsg({ type: "success", text: "تم تكرار الامتحان بكل أسئلته بنجاح ✓" });
      if (res.id) setSelectedQuizId(res.id);
      router.refresh();
    });
  }

  function handleDuplicateQuestion(id: string) {
    setMsg(null);
    startTransition(async () => {
      const res = await duplicateQuestionAction(id);
      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر تكرار السؤال." });
        return;
      }
      setMsg({ type: "success", text: "تم تكرار السؤال ✓" });
      router.refresh();
    });
  }

  function handleMoveQuestion(id: string, dir: "up" | "down") {
    setMsg(null);
    startTransition(async () => {
      const res = await moveQuestionAction(id, dir);
      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر تغيير ترتيب السؤال." });
        return;
      }
      router.refresh();
    });
  }

  function handleAddQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedQuizId) {
      setMsg({ type: "error", text: "اختر امتحاناً أولاً." });
      return;
    }
    setMsg(null);
    startTransition(async () => {
      const res = await upsertQuestionAction({
        quiz_id: selectedQuizId,
        question_type: qType,
        question_text: qText,
        options: qOptions,
        correct_index: qCorrectIndex,
        points: qPoints,
        explanation: qExplanation || null,
        question_image_url: qImageUrl || null,
        explanation_audio_url: qAudioUrl || null,
        sort_order: selectedQuestions.length,
      });

      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر إضافة السؤال." });
        return;
      }
      setMsg({ type: "success", text: "تمت إضافة السؤال بنجاح ✓" });
      setQText("");
      setQOptions(["", "", "", ""]);
      setQCorrectIndex(0);
      setQPoints(1);
      setQExplanation("");
      setQImageUrl("");
      setQAudioUrl("");
      router.refresh();
    });
  }

  function handleDeleteQuestion(id: string) {
    setConfirmTarget({ kind: "question", id });
  }

  function executeConfirmDelete() {
    if (!confirmTarget) return;
    const target = confirmTarget;
    setConfirmTarget(null);
    setMsg(null);
    startTransition(async () => {
      if (target.kind === "quiz") {
        const res = await deleteQuizAction(target.id);
        if (!res.ok) {
          setMsg({ type: "error", text: res.error ?? "تعذر الحذف." });
          return;
        }
        setMsg({ type: "success", text: "تم حذف الامتحان ✓" });
        if (selectedQuizId === target.id) setSelectedQuizId("");
      } else {
        const res = await deleteQuestionAction(target.id);
        if (!res.ok) {
          setMsg({ type: "error", text: res.error ?? "تعذر حذف السؤال." });
          return;
        }
        setMsg({ type: "success", text: "تم حذف السؤال ✓" });
      }
      router.refresh();
    });
  }

  function handleBulkImport() {
    if (!selectedQuizId) {
      setMsg({ type: "error", text: "اختر امتحاناً أولاً." });
      return;
    }
    setMsg(null);
    try {
      let rows: Array<{
        question_type?: string;
        question_text: string;
        options?: string[];
        correct_index?: number;
        points?: number;
        explanation?: string | null;
      }> = [];

      if (importFormat === "json") {
        const parsed = JSON.parse(importText);
        if (!Array.isArray(parsed)) {
          setMsg({
            type: "error",
            text: "صيغة JSON يجب أن تكون مصفوفة أسئلة ([...]).",
          });
          return;
        }
        rows = parsed;
      } else {
        const lines = importText
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length === 0) {
          setMsg({ type: "error", text: "أدخل سطور CSV أولاً." });
          return;
        }
        // Expected columns: question_type,question_text,opt1|opt2|opt3|opt4,correct_index,points,explanation
        const startIdx = lines[0].toLowerCase().startsWith("question_type")
          ? 1
          : 0;
        for (let i = startIdx; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          rows.push({
            question_type: cols[0] || "mcq",
            question_text: cols[1] || "",
            options: cols[2] ? cols[2].split("|").map((o) => o.trim()) : [],
            correct_index: Number(cols[3] || 0),
            points: Number(cols[4] || 1),
            explanation: cols[5] || null,
          });
        }
      }

      startTransition(async () => {
        const res = await bulkImportQuestionsAction(selectedQuizId, rows);
        if (!res.ok) {
          setMsg({ type: "error", text: res.error ?? "تعذر الاستيراد." });
          return;
        }
        setMsg({
          type: "success",
          text: `تم استيراد ${res.inserted ?? 0} سؤال بنجاح ✓`,
        });
        setImportText("");
        router.refresh();
      });
    } catch {
      setMsg({
        type: "error",
        text: "تعذر قراءة البيانات — تأكد من صحة صيغة JSON أو CSV.",
      });
    }
  }

  function handleSaveEssayGrade(attempt: AttemptItem) {
    const draft = essayDrafts[attempt.id] ?? {};
    const grades: Record<string, number> = {};
    for (const eq of essayQuestions) {
      const raw =
        draft[eq.id] ??
        (attempt.essay_grades?.[eq.id] !== undefined
          ? String(attempt.essay_grades[eq.id])
          : "0");
      grades[eq.id] = Math.max(0, Math.min(eq.points, Number(raw) || 0));
    }
    setMsg(null);
    startTransition(async () => {
      const res = await gradeEssayAttemptAction({
        attempt_id: attempt.id,
        essay_grades: grades,
      });
      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر حفظ التصحيح." });
        return;
      }
      setMsg({
        type: "success",
        text: `تم تصحيح المحاولة بنجاح ✓ (${res.percentage ?? 0}%)`,
      });
      router.refresh();
    });
  }

  function handleExportCsv() {
    if (!selectedQuiz) return;
    const headers = [
      "اسم الطالب",
      "كود الطالب",
      "الدرجة",
      "الدرجة النهائية",
      "النسبة %",
      "النتيجة",
      "تبديل التبويب",
      "الحالة",
      "وقت التسليم",
    ];
    const lines = [
      headers.map(sanitizeCsvCell).join(","),
      ...selectedAttempts.map((a) =>
        [
          a.student_name,
          a.student_code ?? "",
          a.score,
          a.max_score,
          a.percentage,
          a.passed ? "ناجح" : "راسب",
          a.tab_switches,
          a.status,
          formatCairoDateTime(a.submitted_at),
        ]
          .map(sanitizeCsvCell)
          .join(",")
      ),
    ];
    const csv = `\uFEFF${lines.join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `quiz-results-${selectedQuiz.id.slice(0, 8)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 text-white">
      {msg && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-bold ${
            msg.type === "success"
              ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
              : "border border-rose-500/30 bg-rose-500/15 text-rose-300"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Create / Edit Quiz Form */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-6 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">
            {editingQuizId ? "تعديل الامتحان" : "إنشاء امتحان / اختبار جديد"}
          </h2>
          {editingQuizId && (
            <button
              type="button"
              onClick={resetQuizForm}
              className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-gray-200 hover:bg-white/20"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        <form onSubmit={handleSaveQuiz} className="mt-4 grid gap-3 md:grid-cols-3">
          <input
            required
            value={quizTitle}
            onChange={(e) => setQuizTitle(e.target.value)}
            placeholder="عنوان الامتحان أو الاختبار"
            className={`${input} md:col-span-2`}
          />
          <select
            value={quizType}
            onChange={(e) =>
              setQuizType(e.target.value as QuizItem["quiz_type"])
            }
            className={input}
          >
            <option value="lesson_quiz">اختبار محاضرة (lesson_quiz)</option>
            <option value="comprehensive_exam">
              امتحان شامل (comprehensive_exam)
            </option>
            <option value="homework_mcq">
              واجب اختيار من متعدد (homework_mcq)
            </option>
          </select>

          <select
            value={quizCourseId}
            onChange={(e) => {
              setQuizCourseId(e.target.value);
              setQuizLessonId("");
            }}
            className={input}
          >
            <option value="">اختر الكورس</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          {quizType !== "comprehensive_exam" && (
            <select
              value={quizLessonId}
              onChange={(e) => setQuizLessonId(e.target.value)}
              className={input}
            >
              <option value="">اختر المحاضرة (اختياري)</option>
              {courseLessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          )}

          <select
            value={showAnswersMode}
            onChange={(e) =>
              setShowAnswersMode(
                e.target.value as QuizItem["show_answers_mode"]
              )
            }
            className={input}
          >
            <option value="immediately">عرض الإجابات فوراً</option>
            <option value="after_end">بعد انتهاء وقت الامتحان</option>
            <option value="never">عدم عرض الإجابات</option>
          </select>

          <div>
            <label className="mb-1 block text-[11px] text-gray-400">
              المدة بالدقائق (1 - 180)
            </label>
            <input
              type="number"
              min={1}
              max={180}
              value={timeLimit}
              onChange={(e) => setTimeLimit(Number(e.target.value))}
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-gray-400">
              نسبة النجاح % (0 - 100)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={passScore}
              onChange={(e) => setPassScore(Number(e.target.value))}
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-gray-400">
              عدد المحاولات (1 - 20)
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(Number(e.target.value))}
              className={input}
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-gray-400">
              يبدأ في (توقيت القاهرة)
            </label>
            <input
              type="datetime-local"
              dir="ltr"
              value={startsAtLocal}
              onChange={(e) => setStartsAtLocal(e.target.value)}
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-gray-400">
              ينتهي في (توقيت القاهرة)
            </label>
            <input
              type="datetime-local"
              dir="ltr"
              value={endsAtLocal}
              onChange={(e) => setEndsAtLocal(e.target.value)}
              className={input}
            />
          </div>
          <input
            value={quizDesc}
            onChange={(e) => setQuizDesc(e.target.value)}
            placeholder="وصف / تعليمات للطلاب (اختياري)"
            className={input}
          />

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-gray-200 md:col-span-3">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={randomizeQuestions}
                onChange={(e) => setRandomizeQuestions(e.target.checked)}
                className="h-4 w-4 accent-[#d64561]"
              />
              ترتيب عشوائي للأسئلة
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
                className="h-4 w-4 accent-[#d64561]"
              />
              ترتيب عشوائي للخيارات
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-[#d64561]"
              />
              منشور للطلاب
            </label>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="btn-shine rounded-full bg-brand py-2.5 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-60 md:col-span-3"
          >
            {isPending
              ? "جاري الحفظ..."
              : editingQuizId
              ? "حفظ تعديلات الامتحان"
              : "إنشاء الامتحان"}
          </button>
        </form>
      </section>

      {/* Quizzes Selector List */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-6 backdrop-blur-xl">
        <h2 className="text-lg font-bold">
          الامتحانات المسجّلة ({quizzes.length})
        </h2>
        {quizzes.length === 0 ? (
          <p className="mt-2 text-xs text-gray-400">
            لا توجد امتحانات بعد — ابدأ بإنشاء امتحان من النموذج أعلاه.
          </p>
        ) : (
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {quizzes.map((q) => {
              const active = q.id === selectedQuizId;
              const qCount = questions.filter((x) => x.quiz_id === q.id).length;
              const aCount = attempts.filter((x) => x.quiz_id === q.id).length;
              return (
                <div
                  key={q.id}
                  onClick={() => setSelectedQuizId(q.id)}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                    active
                      ? "border-brand bg-brand/15"
                      : "border-white/10 bg-[#1e2235] hover:border-white/25"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-white">{q.title}</p>
                      <p className="mt-1 text-[11px] text-gray-300">
                        {QUIZ_TYPE_LABELS[q.quiz_type]} · {qCount} سؤال ·{" "}
                        {aCount} محاولة · {q.time_limit_minutes} دقيقة
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        title="تكرار الامتحان بكل أسئلته"
                        disabled={isPending}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicateQuiz(q.id);
                        }}
                        className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-gray-200 hover:bg-white/20"
                      >
                        <Copy className="h-3 w-3" />
                        تكرار
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          loadQuizIntoForm(q);
                        }}
                        className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-gray-200 hover:bg-white/20"
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteQuiz(q.id, q.title);
                        }}
                        className="rounded-full bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/30"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {selectedQuiz && (
        <>
          {/* Question Bank Builder with Live KaTeX + mhchem Preview */}
          <section className="space-y-5 rounded-3xl border border-white/10 bg-[#161926]/95 p-6 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold">
                  بنك أسئلة: {selectedQuiz.title} ({selectedQuestions.length})
                </h2>
                <p className="mt-0.5 text-xs text-gray-400">
                  يدعم معادلات الرياضيات (<code dir="ltr">$x^2 + \frac&#123;1&#125;&#123;2&#125;$</code>) ومعادلات الكيمياء (<code dir="ltr">$\ce&#123;2H2 + O2 -&gt; 2H2O&#125;$</code>) بمعاينة فورية.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAddQuestion}
              className="space-y-3 rounded-2xl border border-white/10 bg-[#1e2235] p-4"
            >
              <div className="grid gap-3 md:grid-cols-3">
                <select
                  value={qType}
                  onChange={(e) =>
                    setQType(e.target.value as QuestionItem["question_type"])
                  }
                  className={input}
                >
                  <option value="mcq">اختيار من متعدد (MCQ)</option>
                  <option value="true_false">صح وخطأ (True / False)</option>
                  <option value="essay">سؤال مقالي (Essay)</option>
                </select>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  value={qPoints}
                  onChange={(e) => setQPoints(Number(e.target.value))}
                  placeholder="الدرجة"
                  className={input}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={qImageUrl}
                  onChange={(e) => setQImageUrl(e.target.value)}
                  placeholder="رابط صورة للسؤال (اختياري)"
                  className={input}
                />
              </div>

              <textarea
                required
                rows={3}
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                placeholder="اكتب نص السؤال هنا... يمكنك كتابة معادلات مثل $\ce{H2SO4}$ أو $$\int_0^1 x^2 dx$$"
                className={input}
              />

              {qText.trim() && (
                <div className="rounded-xl border border-indigo-500/30 bg-[#121520] p-3">
                  <p className="mb-1 text-[11px] font-bold text-indigo-300">
                    معاينة حية (KaTeX + mhchem):
                  </p>
                  <div className="text-sm text-white">
                    <MathText text={qText} />
                  </div>
                </div>
              )}

              {qType === "mcq" && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-gray-300">
                    الخيارات (حدّد الإجابة الصحيحة):
                  </p>
                  <div className="grid gap-2 md:grid-cols-2">
                    {qOptions.map((opt, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="correct_index"
                            checked={qCorrectIndex === idx}
                            onChange={() => setQCorrectIndex(idx)}
                            className="h-4 w-4 accent-[#d64561]"
                          />
                          <input
                            value={opt}
                            onChange={(e) => {
                              const next = [...qOptions];
                              next[idx] = e.target.value;
                              setQOptions(next);
                            }}
                            placeholder={`الخيار ${idx + 1}`}
                            className={input}
                          />
                        </div>
                        {opt.includes("$") && (
                          <div className="ps-6 text-xs text-indigo-200">
                            <MathText text={opt} />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {qType === "true_false" && (
                <div className="flex gap-4 text-xs font-semibold">
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      checked={qCorrectIndex === 0}
                      onChange={() => setQCorrectIndex(0)}
                      className="h-4 w-4 accent-[#d64561]"
                    />
                    الإجابة الصحيحة: صح
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      checked={qCorrectIndex === 1}
                      onChange={() => setQCorrectIndex(1)}
                      className="h-4 w-4 accent-[#d64561]"
                    />
                    الإجابة الصحيحة: خطأ
                  </label>
                </div>
              )}

              <div className="grid gap-2 md:grid-cols-2">
                <input
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="تفسير الإجابة (اختياري — يدعم KaTeX)"
                  className={input}
                />
                <input
                  dir="ltr"
                  value={qAudioUrl}
                  onChange={(e) => setQAudioUrl(e.target.value)}
                  placeholder="رابط صوت التفسير (اختياري)"
                  className={input}
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="btn-shine rounded-full bg-brand px-6 py-2 text-xs font-bold text-white hover:bg-brand-dark disabled:opacity-60"
              >
                {isPending ? "جاري الإضافة..." : "إضافة السؤال للامتحان"}
              </button>
            </form>

            {/* Bulk Import JSON / CSV */}
            <details className="rounded-2xl border border-white/10 bg-[#1e2235] p-4">
              <summary className="cursor-pointer text-xs font-bold text-indigo-300">
                استيراد أسئلة جماعي (JSON / CSV)
              </summary>
              <div className="mt-3 space-y-3">
                <div className="flex gap-2">
                  {(["json", "csv"] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setImportFormat(fmt)}
                      className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                        importFormat === fmt
                          ? "bg-brand text-white"
                          : "bg-white/10 text-gray-300"
                      }`}
                    >
                      {fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-gray-400">
                  {importFormat === "json"
                    ? 'مثال JSON: [{"question_type":"mcq","question_text":"ناتج $2+2$؟","options":["3","4","5"],"correct_index":1,"points":1}]'
                    : "أعمدة CSV: question_type,question_text,opt1|opt2|opt3|opt4,correct_index,points,explanation"}
                </p>
                <textarea
                  rows={5}
                  dir="ltr"
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="الصق بيانات الأسئلة هنا..."
                  className={`${input} font-mono text-xs`}
                />
                <button
                  type="button"
                  disabled={isPending || !importText.trim()}
                  onClick={handleBulkImport}
                  className="rounded-full bg-indigo-500 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-600 disabled:opacity-50"
                >
                  استيراد الأسئلة الآن
                </button>
              </div>
            </details>

            {/* Existing Questions List */}
            <ul className="space-y-2">
              {selectedQuestions.map((q, idx) => (
                <li
                  key={q.id}
                  className="rounded-2xl border border-white/10 bg-[#141826] p-4 text-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-full bg-white/10 px-2 py-0.5 font-bold">
                          #{idx + 1}
                        </span>
                        <span className="rounded-full bg-brand/20 px-2.5 py-0.5 font-semibold text-brand">
                          {QUESTION_TYPE_LABELS[q.question_type]}
                        </span>
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-300">
                          {q.points} درجة
                        </span>
                      </div>
                      <div className="font-medium text-white">
                        <MathText text={q.question_text} />
                      </div>
                      {q.options.length > 0 && (
                        <ul className="mt-1 grid gap-1 text-xs sm:grid-cols-2">
                          {q.options.map((opt, oi) => (
                            <li
                              key={oi}
                              className={`rounded-lg px-2.5 py-1 ${
                                oi === q.correct_index
                                  ? "bg-emerald-500/15 font-bold text-emerald-300"
                                  : "bg-white/5 text-gray-300"
                              }`}
                            >
                              {oi + 1}. <MathText text={opt} />
                            </li>
                          ))}
                        </ul>
                      )}
                      {q.explanation && (
                        <p className="text-xs text-gray-400">
                          التفسير: <MathText text={q.explanation} />
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      <button
                        type="button"
                        title="تحريك لأعلى"
                        disabled={idx === 0 || isPending}
                        onClick={() => handleMoveQuestion(q.id, "up")}
                        className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-gray-200 hover:bg-white/15 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="تحريك لأسفل"
                        disabled={
                          idx === selectedQuestions.length - 1 || isPending
                        }
                        onClick={() => handleMoveQuestion(q.id, "down")}
                        className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-gray-200 hover:bg-white/15 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="تكرار السؤال"
                        disabled={isPending}
                        onClick={() => handleDuplicateQuestion(q.id)}
                        className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-gray-200 hover:bg-white/15"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-300 hover:bg-rose-500/30"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Attempts, Essay Grading & CSV Export */}
          <section className="space-y-4 rounded-3xl border border-white/10 bg-[#161926]/95 p-6 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">
                  نتائج الطلاب وتصحيح المقالي ({selectedAttempts.length})
                </h2>
                <p className="mt-0.5 text-xs text-gray-400">
                  يمكنك تصحيح الأسئلة المقالية للطلاب أو تصدير النتائج لملف Excel (CSV UTF-8 BOM).
                </p>
              </div>
              <button
                type="button"
                disabled={selectedAttempts.length === 0}
                onClick={handleExportCsv}
                className="rounded-full bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/30 disabled:opacity-40"
              >
                تصدير النتائج CSV ⬇
              </button>
            </div>

            {selectedAttempts.length === 0 ? (
              <p className="text-xs text-gray-400">
                لا توجد محاولات طلاب لهذا الامتحان بعد.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedAttempts.map((a) => {
                  const needsGrading =
                    a.status === "pending_manual_grading" ||
                    essayQuestions.length > 0;
                  return (
                    <div
                      key={a.id}
                      className="space-y-3 rounded-2xl border border-white/10 bg-[#1e2235] p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-bold text-white">
                            {a.student_name}
                          </span>
                          {a.student_code && (
                            <span
                              dir="ltr"
                              className="ms-2 rounded-full bg-white/10 px-2 py-0.5 font-mono text-[11px]"
                            >
                              {a.student_code}
                            </span>
                          )}
                          <span className="ms-2 text-gray-400">
                            {formatCairoDateTime(a.submitted_at)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-white/10 px-3 py-1 font-bold">
                            {a.score} / {a.max_score || selectedQuestions.length}{" "}
                            ({a.percentage}%)
                          </span>
                          <span
                            className={`rounded-full px-3 py-1 font-bold ${
                              a.status === "pending_manual_grading"
                                ? "bg-amber-500/20 text-amber-300"
                                : a.passed
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            {a.status === "pending_manual_grading"
                              ? "بانتظار تصحيح المقالي"
                              : a.passed
                              ? "ناجح ✓"
                              : "راسب"}
                          </span>
                          {a.tab_switches > 0 && (
                            <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-rose-300">
                              تبديل تبويب: {a.tab_switches}
                            </span>
                          )}
                        </div>
                      </div>

                      {needsGrading && essayQuestions.length > 0 && (
                        <div className="space-y-2 border-t border-white/10 pt-3">
                          <p className="font-bold text-amber-300">
                            إجابات الأسئلة المقالية:
                          </p>
                          {essayQuestions.map((eq) => {
                            const studentAns = String(
                              a.answers?.[eq.id] ?? "—"
                            );
                            const currentVal =
                              essayDrafts[a.id]?.[eq.id] ??
                              (a.essay_grades?.[eq.id] !== undefined
                                ? String(a.essay_grades[eq.id])
                                : "");
                            return (
                              <div
                                key={eq.id}
                                className="rounded-xl border border-white/10 bg-[#141826] p-3"
                              >
                                <div className="font-semibold text-gray-200">
                                  <MathText text={eq.question_text} />{" "}
                                  <span className="text-emerald-300">
                                    (الدرجة القصوى: {eq.points})
                                  </span>
                                </div>
                                <p className="mt-1.5 whitespace-pre-wrap rounded-lg bg-[#121520] p-2.5 text-gray-100">
                                  {studentAns}
                                </p>
                                <div className="mt-2 flex items-center gap-2">
                                  <label className="text-gray-300">
                                    درجة الطالب:
                                  </label>
                                  <input
                                    type="number"
                                    step="0.5"
                                    min={0}
                                    max={eq.points}
                                    value={currentVal}
                                    onChange={(e) =>
                                      setEssayDrafts((prev) => ({
                                        ...prev,
                                        [a.id]: {
                                          ...(prev[a.id] ?? {}),
                                          [eq.id]: e.target.value,
                                        },
                                      }))
                                    }
                                    className={`${input} max-w-[120px]`}
                                  />
                                </div>
                              </div>
                            );
                          })}
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleSaveEssayGrade(a)}
                            className="rounded-full bg-brand px-5 py-1.5 font-bold text-white hover:bg-brand-dark disabled:opacity-60"
                          >
                            اعتماد تصحيح المقالي ✓
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.kind === "quiz" ? "حذف الامتحان" : "حذف السؤال"
        }
        message={
          confirmTarget?.kind === "quiz"
            ? `هل أنت متأكد من حذف الامتحان "${confirmTarget.title}" وجميع أسئلته؟`
            : "هل أنت متأكد من حذف هذا السؤال؟"
        }
        confirmLabel="تأكيد الحذف"
        loading={isPending}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={executeConfirmDelete}
      />
    </div>
  );
}
