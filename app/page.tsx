import { Suspense } from "react";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/dal";
import AdminCommandCenter, {
  type CourseRow,
  type GradeRow,
  type LessonRow,
} from "./AdminCommandCenter";
import type { QuizOption } from "./EditToggle";
import type { PlatformSettingsData } from "./PlatformSettingsForm";
import type { LessonOption } from "./StudentSecurityPanel";
import type { TeacherPayoutItem } from "./TeacherEarningsPanel";
import type { PendingPayout, StaffMember } from "./AdminTeachersPanel";
import PaymentRequests from "./PaymentRequests";
import SubscriptionsPanel from "./SubscriptionsPanel";

async function TeacherContent() {
  await connection();
  const { supabase, userId, isAdmin, profile } = await requireTeacher({
    redirectOnFail: true,
  });

  const [
    { data: gradesRaw },
    { data: allCourses },
    { data: lessonsRaw },
    { data: earningsRows },
    { data: payoutRows },
    { data: staffProfiles },
    { data: settingsRow },
    { data: quizRows },
    { count: studentsCount },
    { count: pendingPaymentsCount },
  ] = await Promise.all([
    supabase
      .from("grades")
      .select("id, title")
      .order("sort_order")
      .order("created_at"),
    supabase.from("courses").select("*").order("sort_order").order("created_at"),
    supabase.from("lessons").select("*").order("sort_order").order("created_at"),
    supabase
      .from("teacher_earnings")
      .select("teacher_id, gross_amount, platform_fee, teacher_net"),
    supabase
      .from("teacher_payouts")
      .select("id, teacher_id, amount, method, destination, status, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    isAdmin
      ? supabase
          .from("profiles")
          .select("id, full_name, role, specialty, commission_rate")
          .in("role", ["teacher", "admin"])
          .order("created_at")
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    isAdmin
      ? supabase
          .from("platform_settings")
          .select(
            "platform_name, vodafone_cash_number, instapay_handle, support_whatsapp, default_max_devices, default_lecture_views, default_lecture_validity_days"
          )
          .eq("id", 1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("lesson_quizzes")
      .select("id, title, course_id")
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "student"),
    supabase
      .from("payment_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
  ]);

  const grades: GradeRow[] = (gradesRaw ?? []).map((g) => ({
    id: g.id as string,
    title: g.title as string,
  }));

  const visibleCoursesRaw = isAdmin
    ? (allCourses ?? [])
    : (allCourses ?? []).filter((c) => c.instructor_id === userId);

  const courses: CourseRow[] = visibleCoursesRaw.map((c) => ({
    id: c.id as string,
    grade_id: c.grade_id as string,
    title: c.title as string,
    description: (c.description as string | null) ?? null,
    subject: (c.subject as string | null) ?? null,
    teacher_name: (c.teacher_name as string | null) ?? null,
    price: Number(c.price ?? 0),
    cover_url: (c.cover_url as string | null) ?? null,
    is_published: Boolean(c.is_published),
    enforce_sequential_gating: Boolean(c.enforce_sequential_gating),
  }));

  const visibleCourseIds = new Set(courses.map((c) => c.id));
  const courseTitleMap = new Map(courses.map((c) => [c.id, c.title]));

  const lessons: LessonRow[] = (lessonsRaw ?? [])
    .filter((l) => visibleCourseIds.has(l.course_id as string))
    .map((l) => ({
      id: l.id as string,
      course_id: l.course_id as string,
      title: l.title as string,
      description: (l.description as string | null) ?? null,
      unit_title: (l.unit_title as string | null) ?? null,
      video_url: (l.video_url as string | null) ?? null,
      video_provider: (l.video_provider as string | null) ?? "direct",
      bunny_video_id: (l.bunny_video_id as string | null) ?? null,
      duration_seconds:
        l.duration_seconds !== null && l.duration_seconds !== undefined
          ? Number(l.duration_seconds)
          : 0,
      max_views:
        l.max_views !== null && l.max_views !== undefined
          ? Number(l.max_views)
          : null,
      validity_days:
        l.validity_days !== null && l.validity_days !== undefined
          ? Number(l.validity_days)
          : null,
      publish_at: (l.publish_at as string | null) ?? null,
      min_watch_percent_to_unlock_next:
        l.min_watch_percent_to_unlock_next !== null &&
        l.min_watch_percent_to_unlock_next !== undefined
          ? Number(l.min_watch_percent_to_unlock_next)
          : 75,
      required_quiz_id: (l.required_quiz_id as string | null) ?? null,
      require_homework_submission: Boolean(l.require_homework_submission),
      homework_title: (l.homework_title as string | null) ?? null,
      homework_url: (l.homework_url as string | null) ?? null,
      is_free: Boolean(l.is_free),
      require_previous_completion: Boolean(l.require_previous_completion),
      is_published: Boolean(l.is_published),
    }));

  const lessonOptions: LessonOption[] = lessons.map((l) => ({
    id: l.id,
    title: l.title,
    course_title: courseTitleMap.get(l.course_id) ?? "كورس",
  }));

  const availableQuizzes: QuizOption[] = (quizRows ?? [])
    .filter(
      (q) =>
        isAdmin ||
        !q.course_id ||
        visibleCourseIds.has(q.course_id as string)
    )
    .map((q) => ({
      id: q.id as string,
      title: q.title as string,
    }));

  const platformSettings: PlatformSettingsData = {
    platform_name:
      (settingsRow?.platform_name as string | null) ?? "Lingua",
    vodafone_cash_number:
      (settingsRow?.vodafone_cash_number as string | null) ?? "",
    instapay_handle: (settingsRow?.instapay_handle as string | null) ?? "",
    support_whatsapp: (settingsRow?.support_whatsapp as string | null) ?? "",
    default_max_devices: Number(settingsRow?.default_max_devices ?? 2),
    default_lecture_views: Number(settingsRow?.default_lecture_views ?? 5),
    default_lecture_validity_days: Number(
      settingsRow?.default_lecture_validity_days ?? 30
    ),
  };

  // My earnings summary
  const myEarnings = (earningsRows ?? []).filter(
    (e) => e.teacher_id === userId
  );
  const grossTotal =
    Math.round(
      myEarnings.reduce((s, e) => s + Number(e.gross_amount ?? 0), 0) * 100
    ) / 100;
  const platformFeeTotal =
    Math.round(
      myEarnings.reduce((s, e) => s + Number(e.platform_fee ?? 0), 0) * 100
    ) / 100;
  const netTotal =
    Math.round(
      myEarnings.reduce((s, e) => s + Number(e.teacher_net ?? 0), 0) * 100
    ) / 100;

  const myPayouts: TeacherPayoutItem[] = (payoutRows ?? [])
    .filter((p) => p.teacher_id === userId)
    .map((p) => ({
      id: p.id as string,
      amount: Number(p.amount ?? 0),
      method: (p.method as string) || "vodafone_cash",
      destination: (p.destination as string) || "",
      status: (p.status as string) || "pending",
      created_at: p.created_at as string,
    }));

  const myOut = myPayouts
    .filter((p) => p.status === "pending" || p.status === "paid")
    .reduce((s, p) => s + p.amount, 0);
  const availableBalance = Math.max(
    0,
    Math.round((netTotal - myOut) * 100) / 100
  );

  // Admin overview of all teachers & pending payouts
  const staffList: StaffMember[] = isAdmin
    ? (staffProfiles ?? []).map((sp) => {
        const sid = sp.id as string;
        const tEarn = (earningsRows ?? []).filter((e) => e.teacher_id === sid);
        return {
          id: sid,
          full_name: (sp.full_name as string | null) || "أستاذ",
          role: (sp.role as string) || "teacher",
          specialty: (sp.specialty as string | null) ?? null,
          commission_rate: Number(sp.commission_rate ?? 20),
          course_count: (allCourses ?? []).filter(
            (c) => c.instructor_id === sid
          ).length,
          gross_sales:
            Math.round(
              tEarn.reduce((s, e) => s + Number(e.gross_amount ?? 0), 0) * 100
            ) / 100,
          platform_fee:
            Math.round(
              tEarn.reduce((s, e) => s + Number(e.platform_fee ?? 0), 0) * 100
            ) / 100,
          teacher_net:
            Math.round(
              tEarn.reduce((s, e) => s + Number(e.teacher_net ?? 0), 0) * 100
            ) / 100,
        };
      })
    : [];

  const totalPlatformRevenue =
    Math.round(
      (earningsRows ?? []).reduce(
        (s, e) => s + Number(e.platform_fee ?? 0),
        0
      ) * 100
    ) / 100;

  const pendingPayouts: PendingPayout[] = isAdmin
    ? (payoutRows ?? [])
        .filter((p) => p.status === "pending")
        .map((p) => ({
          id: p.id as string,
          teacher_name:
            staffList.find((s) => s.id === p.teacher_id)?.full_name ?? "مدرس",
          amount: Number(p.amount ?? 0),
          method: (p.method as string) || "vodafone_cash",
          destination: (p.destination as string) || "",
          created_at: p.created_at as string,
        }))
    : [];

  return (
    <AdminCommandCenter
      isAdmin={isAdmin}
      staffName={profile.full_name || "عضو هيئة التدريس"}
      kpi={{
        totalStudents: studentsCount ?? 0,
        pendingPayments: pendingPaymentsCount ?? 0,
        totalCourses: courses.length,
        totalLessons: lessons.length,
      }}
      grades={grades}
      courses={courses}
      lessons={lessons}
      lessonOptions={lessonOptions}
      availableQuizzes={availableQuizzes}
      platformSettings={platformSettings}
      staffList={staffList}
      pendingPayouts={pendingPayouts}
      totalPlatformRevenue={totalPlatformRevenue}
      teacherProfile={{
        full_name: profile.full_name ?? "",
        specialty: profile.specialty ?? "",
        bio: profile.bio ?? "",
        avatar_url: profile.avatar_url ?? "",
      }}
      earningsSummary={{
        grossTotal,
        platformFeeTotal,
        netTotal,
        availableBalance,
        commissionRate: profile.commission_rate,
        salesCount: myEarnings.length,
      }}
      myPayouts={myPayouts}
      paymentRequestsSlot={isAdmin ? <PaymentRequests /> : null}
      subscriptionsSlot={isAdmin ? <SubscriptionsPanel /> : null}
    />
  );
}

function CommandCenterSkeleton() {
  return (
    <div className="min-h-screen bg-[#090A0F] p-8">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-white/[0.08] bg-[#11131C]"
            />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-2xl border border-white/[0.08] bg-[#11131C]" />
      </div>
    </div>
  );
}

export default function TeacherPage() {
  return (
    <Suspense fallback={<CommandCenterSkeleton />}>
      <TeacherContent />
    </Suspense>
  );
}
