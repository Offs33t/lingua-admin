import { Suspense } from "react";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/dal";
import AdminShell from "@/app/components/AdminShell";
import HomeworkReviewPanel, {
  type HomeworkSubmissionItem,
} from "./HomeworkReviewPanel";

async function HomeworkContent() {
  await connection();
  const { supabase, userId, isAdmin, profile } = await requireTeacher({
    redirectOnFail: true,
  });

  const [{ data: courses }, { data: lessons }, { data: subRows }] =
    await Promise.all([
      supabase.from("courses").select("id, title, instructor_id"),
      supabase.from("lessons").select("id, course_id, title"),
      supabase
        .from("homework_submissions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

  const visibleCourses = (courses ?? []).filter(
    (c) => isAdmin || c.instructor_id === userId
  );
  const courseMap = new Map(
    visibleCourses.map((c) => [c.id as string, c.title as string])
  );

  const visibleLessons = (lessons ?? []).filter((l) =>
    courseMap.has(l.course_id as string)
  );
  const lessonMap = new Map(
    visibleLessons.map((l) => [
      l.id as string,
      {
        title: l.title as string,
        course_title: courseMap.get(l.course_id as string) ?? "كورس",
      },
    ])
  );

  const visibleSubs = (subRows ?? []).filter((s) =>
    lessonMap.has(s.lesson_id as string)
  );

  const studentIds = Array.from(
    new Set(visibleSubs.map((s) => s.user_id as string))
  );
  const { data: profiles } = studentIds.length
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
    (profiles ?? []).map((p) => [
      p.id as string,
      {
        full_name: (p.full_name as string | null) || "طالب",
        student_code: (p.student_code as string | null) ?? null,
      },
    ])
  );

  const submissions: HomeworkSubmissionItem[] = visibleSubs.map((s) => {
    const l = lessonMap.get(s.lesson_id as string);
    const st = studentMap.get(s.user_id as string);
    const rawStatus = s.status as string;
    const status: HomeworkSubmissionItem["status"] =
      rawStatus === "approved" || rawStatus === "needs_revision"
        ? rawStatus
        : "submitted";

    return {
      id: s.id as string,
      lesson_id: s.lesson_id as string,
      lesson_title: l?.title ?? "محاضرة",
      course_title: l?.course_title ?? "كورس",
      student_name: st?.full_name ?? "طالب",
      student_code: st?.student_code ?? null,
      file_name: (s.file_name as string | null) ?? null,
      notes: (s.notes as string | null) ?? null,
      status,
      grade:
        s.grade !== null && s.grade !== undefined ? Number(s.grade) : null,
      teacher_feedback: (s.teacher_feedback as string | null) ?? null,
      created_at: (s.created_at as string) ?? "",
      reviewed_at: (s.reviewed_at as string | null) ?? null,
    };
  });

  return (
    <AdminShell
      activeRoute="/homework"
      isAdmin={isAdmin}
      staffName={profile.full_name || "عضو هيئة التدريس"}
      pageTitle="مراجعة واجبات الطلاب"
      pageSubtitle="فتح ملفات الحلول عبر روابط مؤقتة آمنة (300s) واعتماد الدرجات والملاحظات"
    >
      <HomeworkReviewPanel submissions={submissions} />
    </AdminShell>
  );
}

function HomeworkSkeleton() {
  return (
    <div className="min-h-screen bg-[#090A0F] p-8">
      <div className="mx-auto max-w-[1600px] space-y-4">
        <div className="h-32 animate-pulse rounded-2xl border border-white/[0.08] bg-[#11131C]" />
        <div className="h-48 animate-pulse rounded-2xl border border-white/[0.08] bg-[#11131C]" />
      </div>
    </div>
  );
}

export default function HomeworkPage() {
  return (
    <Suspense fallback={<HomeworkSkeleton />}>
      <HomeworkContent />
    </Suspense>
  );
}
