import { Suspense } from "react";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/dal";
import AdminShell from "@/app/components/AdminShell";
import QuizzesManager, {
  type AttemptItem,
  type CourseRef,
  type LessonRef,
  type QuestionItem,
  type QuizItem,
} from "./QuizzesManager";

async function QuizzesContent() {
  await connection();
  const { supabase, userId, isAdmin, profile } = await requireTeacher({
    redirectOnFail: true,
  });

  const [
    { data: allCourses },
    { data: allLessons },
    { data: quizRows },
    { data: questionRows },
    { data: attemptRows },
  ] = await Promise.all([
    supabase
      .from("courses")
      .select("id, title, instructor_id")
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("lessons")
      .select("id, course_id, title")
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("lesson_quizzes")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("quiz_questions")
      .select("*")
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("quiz_attempts")
      .select("*")
      .order("submitted_at", { ascending: false })
      .limit(200),
  ]);

  const courses: CourseRef[] = (allCourses ?? [])
    .filter((c) => isAdmin || c.instructor_id === userId)
    .map((c) => ({ id: c.id as string, title: c.title as string }));

  const courseIds = new Set(courses.map((c) => c.id));

  const lessons: LessonRef[] = (allLessons ?? [])
    .filter((l) => courseIds.has(l.course_id as string))
    .map((l) => ({
      id: l.id as string,
      course_id: l.course_id as string,
      title: l.title as string,
    }));

  const lessonIds = new Set(lessons.map((l) => l.id));

  const quizzes: QuizItem[] = (quizRows ?? [])
    .filter(
      (q) =>
        isAdmin ||
        (q.course_id && courseIds.has(q.course_id as string)) ||
        (q.lesson_id && lessonIds.has(q.lesson_id as string))
    )
    .map((q) => ({
      id: q.id as string,
      title: (q.title as string) ?? "اختبار",
      description: (q.description as string | null) ?? null,
      quiz_type:
        q.quiz_type === "comprehensive_exam" || q.quiz_type === "homework_mcq"
          ? q.quiz_type
          : "lesson_quiz",
      course_id: (q.course_id as string | null) ?? null,
      lesson_id: (q.lesson_id as string | null) ?? null,
      time_limit_minutes: Number(q.time_limit_minutes ?? 10),
      pass_score: Number(q.pass_score ?? 60),
      max_attempts: Number(q.max_attempts ?? 1),
      randomize_questions: Boolean(q.randomize_questions ?? true),
      shuffle_options: Boolean(q.shuffle_options ?? true),
      show_answers_mode:
        q.show_answers_mode === "after_end" || q.show_answers_mode === "never"
          ? q.show_answers_mode
          : "immediately",
      is_published: Boolean(q.is_published ?? true),
      starts_at: (q.starts_at as string | null) ?? null,
      ends_at: (q.ends_at as string | null) ?? null,
    }));

  const visibleQuizIds = new Set(quizzes.map((q) => q.id));

  const questions: QuestionItem[] = (questionRows ?? [])
    .filter((q) => visibleQuizIds.has(q.quiz_id as string))
    .map((q) => ({
      id: q.id as string,
      quiz_id: q.quiz_id as string,
      question_type:
        q.question_type === "true_false" || q.question_type === "essay"
          ? q.question_type
          : "mcq",
      question_text: (q.question_text as string) ?? "",
      options: Array.isArray(q.options)
        ? (q.options as unknown[]).map((o) => String(o ?? ""))
        : [],
      correct_index: Number(q.correct_index ?? 0),
      points: Number(q.points ?? 1),
      explanation: (q.explanation as string | null) ?? null,
      question_image_url: (q.question_image_url as string | null) ?? null,
      explanation_audio_url:
        (q.explanation_audio_url as string | null) ?? null,
      sort_order: Number(q.sort_order ?? 0),
    }));

  const visibleAttemptsRaw = (attemptRows ?? []).filter((a) =>
    visibleQuizIds.has(a.quiz_id as string)
  );

  const studentIds = Array.from(
    new Set(visibleAttemptsRaw.map((a) => a.user_id as string))
  );
  const { data: studentProfiles } = studentIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name, student_code")
        .in("id", studentIds)
    : {
        data: [] as {
          id: string;
          full_name: string | null;
          student_code: string | null;
        }[],
      };

  const studentMap = new Map(
    (studentProfiles ?? []).map((p) => [
      p.id as string,
      {
        full_name: (p.full_name as string | null) || "طالب",
        student_code: (p.student_code as string | null) ?? null,
      },
    ])
  );

  const attempts: AttemptItem[] = visibleAttemptsRaw.map((a) => {
    const st = studentMap.get(a.user_id as string);
    return {
      id: a.id as string,
      quiz_id: a.quiz_id as string,
      user_id: a.user_id as string,
      student_name: st?.full_name ?? "طالب",
      student_code: st?.student_code ?? null,
      answers: (a.answers as Record<string, unknown>) ?? {},
      essay_grades: (a.essay_grades as Record<string, number>) ?? {},
      score: Number(a.score ?? 0),
      max_score: Number(a.max_score ?? 0),
      percentage: Number(a.percentage ?? 0),
      passed: Boolean(a.passed),
      tab_switches: Number(a.tab_switches ?? 0),
      status: (a.status as string) || "submitted",
      submitted_at: (a.submitted_at as string) ?? "",
    };
  });

  return (
    <AdminShell
      activeRoute="/quizzes"
      isAdmin={isAdmin}
      staffName={profile.full_name || "عضو هيئة التدريس"}
      pageTitle="الامتحانات وبنك الأسئلة وتصحيح المقالي"
      pageSubtitle="إنشاء الامتحانات، استيراد الأسئلة، معاينة KaTeX و mhchem، وتصدير النتائج"
    >
      <QuizzesManager
        quizzes={quizzes}
        questions={questions}
        attempts={attempts}
        courses={courses}
        lessons={lessons}
      />
    </AdminShell>
  );
}

function QuizzesSkeleton() {
  return (
    <div className="min-h-screen bg-[#090A0F] p-8">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <div className="h-44 animate-pulse rounded-2xl border border-white/[0.08] bg-[#11131C]" />
        <div className="h-64 animate-pulse rounded-2xl border border-white/[0.08] bg-[#11131C]" />
      </div>
    </div>
  );
}

export default function QuizzesPage() {
  return (
    <Suspense fallback={<QuizzesSkeleton />}>
      <QuizzesContent />
    </Suspense>
  );
}
