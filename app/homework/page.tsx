import { Suspense } from "react";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/dal";
import AdminShell from "@/app/components/AdminShell";
import LinguaBrandMotion from "@/components/LinguaBrandMotion";
import HomeworkReviewPanel, {
  type HomeworkSubmissionItem,
} from "./HomeworkReviewPanel";

async function HomeworkContent() {
  await connection();
  const { supabase, userId, isAdmin, profile } = await requireTeacher({
    redirectOnFail: true,
  });

  const [
    { data: courses },
    { data: lessons },
    { data: hwItems },
    { data: subRows },
  ] = await Promise.all([
    supabase.from("courses").select("id, title, instructor_id"),
    supabase.from("lessons").select("id, course_id, title, homework_title"),
    supabase
      .from("lesson_items")
      .select("id, lesson_id, title")
      .eq("item_type", "homework"),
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
        course_id: l.course_id as string,
        course_title: courseMap.get(l.course_id as string) ?? "كورس",
        homework_title: (l.homework_title as string | null) ?? null,
      },
    ])
  );

  const hwItemMap = new Map(
    (hwItems ?? []).map((it) => [it.id as string, it.title as string])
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

    const lessonItemId = (s.lesson_item_id as string | null) ?? null;
    const homeworkTitle =
      (lessonItemId ? hwItemMap.get(lessonItemId) : null) ??
      l?.homework_title ??
      "واجب الحصة";

    return {
      id: s.id as string,
      course_id: l?.course_id ?? "",
      lesson_id: s.lesson_id as string,
      lesson_item_id: lessonItemId,
      homework_title: homeworkTitle,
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
      pageSubtitle="فتح ملفات الحلول عبر روابط مؤقتة آمنة (300s) واعتماد الدرجات والملاحظات مع دعم تعدد الواجبات"
    >
      <HomeworkReviewPanel submissions={submissions} />
    </AdminShell>
  );
}

function HomeworkSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090A0F] p-8">
      <LinguaBrandMotion variant="loader" label="جاري تحميل تسليمات الواجبات..." />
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
