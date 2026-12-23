"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Copy, FolderEdit, Share2 } from "lucide-react";
import AdminShell, { type DashboardSection } from "./components/AdminShell";
import SlideOverDrawer from "./components/SlideOverDrawer";
import SubmitButton from "./components/SubmitButton";
import EditToggle, { type QuizOption } from "./EditToggle";
import LessonItemsBuilder from "./LessonItemsBuilder";
import MediaUploadField from "./MediaUploadField";
import BunnyUploadField from "./BunnyUploadField";
import ConfirmDeleteButton from "./ConfirmDeleteButton";
import PlatformSettingsForm, {
  type PlatformSettingsData,
} from "./PlatformSettingsForm";
import StudentSecurityPanel, {
  type LessonOption,
} from "./StudentSecurityPanel";
import TeacherEarningsPanel, {
  type TeacherPayoutItem,
} from "./TeacherEarningsPanel";
import AdminTeachersPanel, {
  type PendingPayout,
  type StaffMember,
} from "./AdminTeachersPanel";
import {
  addCourse,
  addGrade,
  addLesson,
  deleteItem,
  duplicateCourseAction,
  duplicateLessonAction,
  moveItem,
  moveLessonToUnitAction,
  renameUnitAction,
  toggleFree,
  togglePrerequisite,
  togglePublish,
} from "./actions";
import { formatCairoDateTime } from "@/lib/datetime";

const input =
  "w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25";
const smallBtn =
  "rounded-lg px-2.5 py-1 text-xs font-semibold transition active:scale-95";

export type GradeRow = {
  id: string;
  title: string;
};

export type CourseRow = {
  id: string;
  grade_id: string;
  title: string;
  description: string | null;
  subject: string | null;
  teacher_name: string | null;
  price: number;
  cover_url: string | null;
  is_published: boolean;
  enforce_sequential_gating: boolean;
};

export type LessonRow = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  unit_title: string | null;
  video_url: string | null;
  video_provider: string | null;
  bunny_video_id: string | null;
  duration_seconds: number | null;
  max_views: number | null;
  validity_days: number | null;
  publish_at: string | null;
  min_watch_percent_to_unlock_next: number | null;
  required_quiz_id: string | null;
  require_homework_submission: boolean;
  homework_title: string | null;
  homework_url: string | null;
  is_free: boolean;
  require_previous_completion: boolean;
  is_published: boolean;
};

function Hidden({ name, value }: { name: string; value: string | boolean }) {
  return <input type="hidden" name={name} value={String(value)} />;
}

function MoveButtons({
  table,
  id,
}: {
  table: "courses" | "lessons";
  id: string;
}) {
  return (
    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
      {(["up", "down"] as const).map((dir) => (
        <form key={dir} action={moveItem}>
          <Hidden name="table" value={table} />
          <Hidden name="id" value={id} />
          <Hidden name="dir" value={dir} />
          <button
            aria-label={dir === "up" ? "لفوق" : "لتحت"}
            className={`${smallBtn} border border-white/[0.08] bg-white/[0.04] text-slate-200 hover:bg-white/10`}
          >
            {dir === "up" ? "↑" : "↓"}
          </button>
        </form>
      ))}
    </div>
  );
}

const SECTION_META: Record<
  DashboardSection,
  { title: string; subtitle: string }
> = {
  overview: {
    title: "نظرة عامة — مركز القيادة",
    subtitle: "ملخص حي لحالة المنصة، الكورسات، والطلبات المعلقة",
  },
  content: {
    title: "إدارة المحتوى والكورسات",
    subtitle: "عرض متقابل للسنوات والكورسات والمحاضرات مع نوافذ إضافة وتعديل جانبية",
  },
  students: {
    title: "أمان الطلاب والأجهزة",
    subtitle: "إدارة الأجهزة المسجلة، الحظر، تمديد المشاهدات، والفتح الاستثنائي",
  },
  finance: {
    title: "المالية والمدرسين والأرباح",
    subtitle: "تقسيم العمولات، طلبات السحب، طلبات الدفع، وشحن المحافظ",
  },
  settings: {
    title: "إعدادات المنصة العامة",
    subtitle: "بيانات الدفع اليدوي، الدعم الفني، والقيود الافتراضية",
  },
};

export default function AdminCommandCenter({
  isAdmin,
  staffName,
  kpi,
  grades,
  courses,
  lessons,
  lessonOptions,
  availableQuizzes,
  platformSettings,
  staffList,
  pendingPayouts,
  totalPlatformRevenue,
  teacherProfile,
  earningsSummary,
  myPayouts,
  paymentRequestsSlot,
  subscriptionsSlot,
}: {
  isAdmin: boolean;
  staffName: string;
  kpi: {
    totalStudents: number;
    pendingPayments: number;
    totalCourses: number;
    totalLessons: number;
  };
  grades: GradeRow[];
  courses: CourseRow[];
  lessons: LessonRow[];
  lessonOptions: LessonOption[];
  availableQuizzes: QuizOption[];
  platformSettings: PlatformSettingsData;
  staffList: StaffMember[];
  pendingPayouts: PendingPayout[];
  totalPlatformRevenue: number;
  teacherProfile: {
    full_name: string;
    specialty: string;
    bio: string;
    avatar_url: string;
  };
  earningsSummary: {
    grossTotal: number;
    platformFeeTotal: number;
    netTotal: number;
    availableBalance: number;
    commissionRate: number;
    salesCount: number;
  };
  myPayouts: TeacherPayoutItem[];
  paymentRequestsSlot: React.ReactNode;
  subscriptionsSlot: React.ReactNode;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") as DashboardSection | null;
  const validInitial: DashboardSection =
    initialTab &&
    ["overview", "content", "students", "finance", "settings"].includes(
      initialTab
    ) &&
    (initialTab !== "settings" || isAdmin)
      ? initialTab
      : "overview";

  const [section, setSection] = useState<DashboardSection>(validInitial);
  const [selectedGradeId, setSelectedGradeId] = useState<string>(
    grades[0]?.id ?? ""
  );
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    courses[0]?.id ?? ""
  );

  // Slide-over drawers state
  const [gradeDrawerOpen, setGradeDrawerOpen] = useState(false);
  const [courseDrawerOpen, setCourseDrawerOpen] = useState(false);
  const [lessonDrawerOpen, setLessonDrawerOpen] = useState(false);
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);
  const [newLessonProvider, setNewLessonProvider] = useState<string>("direct");
  const [isMutating, startMutation] = useTransition();
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [unitDrawerOpen, setUnitDrawerOpen] = useState(false);
  const [editingUnitOld, setEditingUnitOld] = useState("");
  const [editingUnitNew, setEditingUnitNew] = useState("");

  function showToast(text: string) {
    setToastMsg(text);
    setTimeout(() => setToastMsg((prev) => (prev === text ? null : prev)), 3000);
  }

  function handleCopyCourseShareLink(courseId: string) {
    const base = (
      process.env.NEXT_PUBLIC_STUDENT_APP_URL || "https://lingua-edu.vercel.app"
    ).replace(/\/+$/, "");
    const url = `${base}/courses/${courseId}`;
    navigator.clipboard?.writeText(url).then(() => {
      showToast("تم نسخ رابط مشاركة الكورس ✓");
    });
  }

  const activeGradeId =
    grades.some((g) => g.id === selectedGradeId)
      ? selectedGradeId
      : grades[0]?.id ?? "";

  const gradeCourses = useMemo(
    () =>
      activeGradeId
        ? courses.filter((c) => c.grade_id === activeGradeId)
        : courses,
    [courses, activeGradeId]
  );

  const activeCourse = useMemo(() => {
    const found = gradeCourses.find((c) => c.id === selectedCourseId);
    return found ?? gradeCourses[0] ?? null;
  }, [gradeCourses, selectedCourseId]);

  const activeCourseLessons = useMemo(
    () =>
      activeCourse
        ? lessons.filter((l) => l.course_id === activeCourse.id)
        : [],
    [lessons, activeCourse]
  );

  const activeCourseUnits = useMemo(() => {
    const set = new Set<string>();
    for (const l of activeCourseLessons) {
      if (l.unit_title?.trim()) set.add(l.unit_title.trim());
    }
    return Array.from(set);
  }, [activeCourseLessons]);

  const meta = SECTION_META[section];

  return (
    <AdminShell
      activeRoute="/"
      activeSection={section}
      onSelectSection={setSection}
      isAdmin={isAdmin}
      staffName={staffName}
      pageTitle={meta.title}
      pageSubtitle={meta.subtitle}
      headerActions={
        <>
          {grades.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSection("content");
                setCourseDrawerOpen(true);
              }}
              className="rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-[#F43F5E]/20 transition hover:bg-[#E11D48] active:scale-95"
            >
              + إضافة كورس
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setSettingsDrawerOpen(true)}
              className="rounded-xl border border-white/[0.08] bg-[#11131C] px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/[0.08]"
            >
              ⚙ الإعدادات
            </button>
          )}
        </>
      }
    >
      {/* Hero KPI Strip — 4 Horizontal Cards */}
      <section className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              إجمالي الطلاب
            </span>
            <span className="rounded-lg bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-300">
              Students
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-white">
            {kpi.totalStudents.toLocaleString("ar-EG")}
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              طلبات الشحن المعلقة
            </span>
            <span
              className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                kpi.pendingPayments > 0
                  ? "bg-[#F43F5E]/20 text-[#F43F5E]"
                  : "bg-emerald-500/15 text-emerald-300"
              }`}
            >
              {kpi.pendingPayments > 0 ? "بانتظار المراجعة" : "لا يوجد معلق"}
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-white">
            {kpi.pendingPayments.toLocaleString("ar-EG")}
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              إجمالي الكورسات
            </span>
            <span className="rounded-lg bg-indigo-500/15 px-2 py-0.5 text-[11px] font-bold text-indigo-300">
              Courses
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-white">
            {kpi.totalCourses.toLocaleString("ar-EG")}
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-4 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              إجمالي المحاضرات
            </span>
            <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
              Lessons
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-white">
            {kpi.totalLessons.toLocaleString("ar-EG")}
          </p>
        </div>
      </section>

      {/* SECTION 1: OVERVIEW (Bento 12-Col) */}
      {section === "overview" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Quick Actions Bar */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-12">
            <button
              type="button"
              onClick={() => setSection("content")}
              className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#11131C]/90 px-4 py-3.5 text-right transition hover:border-[#F43F5E]/40 hover:bg-[#11131C]"
            >
              <div>
                <p className="text-xs font-bold text-white">إدارة الكورسات</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {courses.length} كورس · {lessons.length} محاضرة
                </p>
              </div>
              <span className="text-lg text-[#F43F5E]">◫</span>
            </button>

            <button
              type="button"
              onClick={() => setSection("students")}
              className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#11131C]/90 px-4 py-3.5 text-right transition hover:border-[#F43F5E]/40 hover:bg-[#11131C]"
            >
              <div>
                <p className="text-xs font-bold text-white">أمان الطلاب</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  الأجهزة والتمديدات
                </p>
              </div>
              <span className="text-lg text-sky-400">⛨</span>
            </button>

            <Link
              href="/quizzes"
              className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#11131C]/90 px-4 py-3.5 text-right transition hover:border-[#F43F5E]/40 hover:bg-[#11131C]"
            >
              <div>
                <p className="text-xs font-bold text-white">الامتحانات</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  بنك الأسئلة وتصحيح المقالي
                </p>
              </div>
              <span className="text-lg text-indigo-400">✎</span>
            </Link>

            <Link
              href="/homework"
              className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#11131C]/90 px-4 py-3.5 text-right transition hover:border-[#F43F5E]/40 hover:bg-[#11131C]"
            >
              <div>
                <p className="text-xs font-bold text-white">مراجعة الواجبات</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  اعتماد الحلول والدرجات
                </p>
              </div>
              <span className="text-lg text-emerald-400">☑</span>
            </Link>
          </div>

          {isAdmin ? (
            <>
              <div className="space-y-5 lg:col-span-7">
                {paymentRequestsSlot}
              </div>
              <div className="space-y-5 lg:col-span-5">
                {subscriptionsSlot}
              </div>
            </>
          ) : (
            <div className="lg:col-span-12">
              <TeacherEarningsPanel
                profile={teacherProfile}
                grossTotal={earningsSummary.grossTotal}
                platformFeeTotal={earningsSummary.platformFeeTotal}
                netTotal={earningsSummary.netTotal}
                availableBalance={earningsSummary.availableBalance}
                commissionRate={earningsSummary.commissionRate}
                salesCount={earningsSummary.salesCount}
                payouts={myPayouts}
              />
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: CONTENT & COURSES (Horizontal Split-Pane) */}
      {section === "content" && (
        <div className="space-y-5">
          {toastMsg && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300">
              {toastMsg}
            </div>
          )}
          {/* Grade Horizontal Filter Strip + Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-3.5 backdrop-blur-xl">
            <div className="flex flex-wrap items-center gap-2">
              {grades.length === 0 ? (
                <span className="px-2 text-xs text-slate-400">
                  {isAdmin
                    ? "ابدأ بإضافة سنة دراسية."
                    : "لم تضف الإدارة سنوات دراسية بعد."}
                </span>
              ) : (
                grades.map((g) => {
                  const active = g.id === activeGradeId;
                  const count = courses.filter((c) => c.grade_id === g.id).length;
                  return (
                    <div key={g.id} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedGradeId(g.id)}
                        className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                          active
                            ? "bg-[#F43F5E] text-white shadow-sm shadow-[#F43F5E]/30"
                            : "border border-white/[0.08] bg-[#090A0F]/80 text-slate-300 hover:text-white"
                        }`}
                      >
                        {g.title}{" "}
                        <span className="ms-1 opacity-75">({count})</span>
                      </button>
                      {isAdmin && active && (
                        <form action={deleteItem}>
                          <Hidden name="table" value="grades" />
                          <Hidden name="id" value={g.id} />
                          <ConfirmDeleteButton
                            label="حذف"
                            confirmMessage={`هل أنت متأكد من حذف "${g.title}" وكل الكورسات والمحاضرات المرتبطة بها؟`}
                            className="rounded-xl bg-rose-500/15 px-2.5 py-2 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25"
                          />
                        </form>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setGradeDrawerOpen(true)}
                  className="rounded-xl border border-white/[0.08] bg-[#090A0F] px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/[0.06]"
                >
                  + إضافة سنة
                </button>
              )}
              {grades.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCourseDrawerOpen(true)}
                  className="rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#E11D48]"
                >
                  + إضافة كورس
                </button>
              )}
            </div>
          </div>

          {/* Widescreen Split-Pane: Courses (5 cols) | Selected Course Lessons (7 cols) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Right Pane: Courses List */}
            <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-4 backdrop-blur-xl lg:col-span-5">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <h2 className="text-sm font-bold text-white">
                  الكورسات ({gradeCourses.length})
                </h2>
                <span className="text-[11px] text-slate-400">
                  اختر كورساً لعرض محاضراته
                </span>
              </div>

              {gradeCourses.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  لا توجد كورسات في هذه السنة بعد.
                </div>
              ) : (
                <div className="max-h-[68vh] space-y-2.5 overflow-y-auto pe-1">
                  {gradeCourses.map((c) => {
                    const isSelected = activeCourse?.id === c.id;
                    const cLessonsCount = lessons.filter(
                      (l) => l.course_id === c.id
                    ).length;

                    return (
                      <div
                        key={c.id}
                        onClick={() => setSelectedCourseId(c.id)}
                        className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                          isSelected
                            ? "border-[#F43F5E]/60 bg-[#F43F5E]/[0.08]"
                            : "border-white/[0.08] bg-[#090A0F]/70 hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {c.cover_url && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={c.cover_url}
                              alt={c.title}
                              loading="lazy"
                              className="h-14 w-20 shrink-0 rounded-xl border border-white/[0.08] object-cover"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="truncate text-sm font-bold text-white">
                                {c.title}
                              </h3>
                              {c.subject && (
                                <span className="rounded-md bg-[#F43F5E]/15 px-2 py-0.5 text-[10px] font-bold text-[#F43F5E]">
                                  {c.subject}
                                </span>
                              )}
                              <span className="rounded-md border border-white/[0.08] bg-[#11131C] px-2 py-0.5 text-[10px] font-bold text-slate-200">
                                {c.price > 0 ? `${c.price} ج.م` : "مجاني"}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {c.teacher_name ? `أ. ${c.teacher_name} · ` : ""}
                              {cLessonsCount} محاضرة
                              {c.enforce_sequential_gating
                                ? " · مسار إلزامي ✓"
                                : ""}
                            </p>
                          </div>
                        </div>

                        <div
                          className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoveButtons table="courses" id={c.id} />
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              title="نسخ رابط مشاركة الكورس"
                              onClick={() => handleCopyCourseShareLink(c.id)}
                              className={`${smallBtn} flex items-center gap-1 border border-white/[0.08] bg-white/[0.04] text-slate-200 hover:bg-white/10`}
                            >
                              <Share2 className="h-3 w-3" />
                              مشاركة
                            </button>
                            <button
                              type="button"
                              title="تكرار الكورس بكل حصصه وعناصره"
                              disabled={isMutating}
                              onClick={() => {
                                startMutation(async () => {
                                  const res = await duplicateCourseAction(c.id);
                                  if (res.ok) {
                                    showToast("تم نسخ الكورس وحصصه بنجاح ✓");
                                    router.refresh();
                                  }
                                });
                              }}
                              className={`${smallBtn} flex items-center gap-1 border border-white/[0.08] bg-white/[0.04] text-slate-200 hover:bg-white/10 disabled:opacity-50`}
                            >
                              <Copy className="h-3 w-3" />
                              نسخ
                            </button>
                            <EditToggle
                              table="courses"
                              id={c.id}
                              title={c.title}
                              description={c.description}
                              subject={c.subject}
                              teacherName={c.teacher_name}
                              price={c.price}
                              coverUrl={c.cover_url}
                              enforceSequentialGating={
                                c.enforce_sequential_gating
                              }
                            />
                            <form action={togglePublish}>
                              <Hidden name="table" value="courses" />
                              <Hidden name="id" value={c.id} />
                              <Hidden name="current" value={c.is_published} />
                              <button
                                className={`${smallBtn} ${
                                  c.is_published
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : "bg-white/10 text-slate-300"
                                }`}
                              >
                                {c.is_published ? "منشور ✓" : "مخفي"}
                              </button>
                            </form>
                            <form action={deleteItem}>
                              <Hidden name="table" value="courses" />
                              <Hidden name="id" value={c.id} />
                              <ConfirmDeleteButton
                                label="حذف"
                                confirmMessage={`هل أنت متأكد من حذف كورس "${c.title}"؟`}
                                className={`${smallBtn} bg-rose-500/20 text-rose-300 hover:bg-rose-500/30`}
                              />
                            </form>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Left Pane: Selected Course Lessons */}
            <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-5 backdrop-blur-xl lg:col-span-7">
              {!activeCourse ? (
                <div className="py-16 text-center text-xs text-slate-400">
                  اختر كورساً من القائمة المقابلة لإدارة محاضراته.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                    <div>
                      <h2 className="text-base font-bold text-white">
                        محاضرات: {activeCourse.title} ({activeCourseLessons.length})
                      </h2>
                      {activeCourse.description && (
                        <p className="mt-0.5 text-xs text-slate-400">
                          {activeCourse.description}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNewLessonProvider("direct");
                        setLessonDrawerOpen(true);
                      }}
                      className="rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#E11D48] active:scale-95"
                    >
                      + إضافة محاضرة
                    </button>
                  </div>

                  {activeCourseUnits.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#090A0F]/60 px-3 py-2">
                      <span className="text-[11px] font-bold text-slate-400">
                        الوحدات ({activeCourseUnits.length}):
                      </span>
                      {activeCourseUnits.map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => {
                            setEditingUnitOld(u);
                            setEditingUnitNew(u);
                            setUnitDrawerOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold text-indigo-300 transition hover:bg-indigo-500/25"
                        >
                          <FolderEdit className="h-3 w-3" />
                          {u}
                        </button>
                      ))}
                    </div>
                  )}

                  {activeCourseLessons.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/[0.1] py-12 text-center text-xs text-slate-400">
                      لا توجد محاضرات في هذا الكورس بعد — اضغط &quot;+ إضافة محاضرة&quot; للبدء.
                    </div>
                  ) : (
                    <ul className="max-h-[65vh] space-y-2.5 overflow-y-auto pe-1">
                      {activeCourseLessons.map((l, idx) => (
                        <li
                          key={l.id}
                          className="rounded-xl border border-white/[0.08] bg-[#090A0F]/80 p-3.5 text-sm"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-bold text-slate-400">
                                  #{idx + 1}
                                </span>
                                <span className="font-bold text-white">
                                  {l.title}
                                </span>
                                {l.unit_title && (
                                  <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                                    {l.unit_title}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {l.video_provider === "bunny" &&
                                l.bunny_video_id ? (
                                  <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                                    Bunny Stream ✓
                                  </span>
                                ) : l.video_url ? (
                                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                    {l.video_provider === "youtube_free"
                                      ? "YouTube مجاني ✓"
                                      : "فيديو مباشر ✓"}
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                                    بدون فيديو
                                  </span>
                                )}
                                {l.homework_url && (
                                  <span className="rounded-md bg-[#F43F5E]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F43F5E]">
                                    واجب مرفق ✓
                                  </span>
                                )}
                                {l.require_homework_submission && (
                                  <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                                    واجب إلزامي
                                  </span>
                                )}
                                {l.publish_at && (
                                  <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                                    مجدولة: {formatCairoDateTime(l.publish_at)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <MoveButtons table="lessons" id={l.id} />
                              <LessonItemsBuilder
                                lessonId={l.id}
                                lessonTitle={l.title}
                                courseId={activeCourse.id}
                                availableQuizzes={availableQuizzes}
                              />
                              {activeCourseUnits.length > 0 && (
                                <select
                                  aria-label="نقل الحصة لوحدة"
                                  value={l.unit_title ?? ""}
                                  disabled={isMutating}
                                  onChange={(e) => {
                                    const nextUnit = e.target.value || null;
                                    startMutation(async () => {
                                      const res = await moveLessonToUnitAction({
                                        lesson_id: l.id,
                                        unit_title: nextUnit,
                                      });
                                      if (res.ok) {
                                        showToast("تم نقل الحصة للوحدة ✓");
                                        router.refresh();
                                      }
                                    });
                                  }}
                                  className="rounded-lg border border-white/[0.08] bg-[#11131C] px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-[#F43F5E]"
                                >
                                  <option value="">بدون وحدة</option>
                                  {activeCourseUnits.map((u) => (
                                    <option key={u} value={u}>
                                      {u}
                                    </option>
                                  ))}
                                </select>
                              )}
                              <button
                                type="button"
                                title="تكرار الحصة بكل عناصرها"
                                disabled={isMutating}
                                onClick={() => {
                                  startMutation(async () => {
                                    const res = await duplicateLessonAction(l.id);
                                    if (res.ok) {
                                      showToast("تم تكرار الحصة وعناصرها ✓");
                                      router.refresh();
                                    }
                                  });
                                }}
                                className={`${smallBtn} flex items-center gap-1 border border-white/[0.08] bg-white/[0.04] text-slate-200 hover:bg-white/10 disabled:opacity-50`}
                              >
                                <Copy className="h-3 w-3" />
                                تكرار
                              </button>
                              <EditToggle
                                table="lessons"
                                id={l.id}
                                title={l.title}
                                description={l.description}
                                unitTitle={l.unit_title}
                                videoUrl={l.video_url}
                                videoProvider={l.video_provider}
                                bunnyVideoId={l.bunny_video_id}
                                durationSeconds={l.duration_seconds}
                                maxViews={l.max_views}
                                validityDays={l.validity_days}
                                publishAt={l.publish_at}
                                minWatchPercentToUnlockNext={
                                  l.min_watch_percent_to_unlock_next
                                }
                                requiredQuizId={l.required_quiz_id}
                                requireHomeworkSubmission={
                                  l.require_homework_submission
                                }
                                homeworkTitle={l.homework_title}
                                homeworkUrl={l.homework_url}
                                availableQuizzes={availableQuizzes}
                              />
                              <form action={toggleFree}>
                                <Hidden name="id" value={l.id} />
                                <Hidden name="current" value={l.is_free} />
                                <button
                                  className={`${smallBtn} ${
                                    l.is_free
                                      ? "bg-[#F43F5E] text-white"
                                      : "bg-white/10 text-slate-200"
                                  }`}
                                >
                                  {l.is_free ? "تجريبي" : "مدفوع"}
                                </button>
                              </form>
                              <form action={togglePrerequisite}>
                                <Hidden name="id" value={l.id} />
                                <Hidden
                                  name="current"
                                  value={l.require_previous_completion}
                                />
                                <button
                                  className={`${smallBtn} ${
                                    l.require_previous_completion
                                      ? "bg-amber-500/20 text-amber-300"
                                      : "bg-white/10 text-slate-300"
                                  }`}
                                >
                                  {l.require_previous_completion
                                    ? "تسلسل إجباري"
                                    : "فتح حر"}
                                </button>
                              </form>
                              <form action={togglePublish}>
                                <Hidden name="table" value="lessons" />
                                <Hidden name="id" value={l.id} />
                                <Hidden name="current" value={l.is_published} />
                                <button
                                  className={`${smallBtn} ${
                                    l.is_published
                                      ? "bg-emerald-500/20 text-emerald-300"
                                      : "bg-white/10 text-slate-300"
                                  }`}
                                >
                                  {l.is_published ? "منشورة ✓" : "مخفية"}
                                </button>
                              </form>
                              <form action={deleteItem}>
                                <Hidden name="table" value="lessons" />
                                <Hidden name="id" value={l.id} />
                                <ConfirmDeleteButton
                                  label="حذف"
                                  confirmMessage={`هل أنت متأكد من حذف محاضرة "${l.title}"؟`}
                                  className={`${smallBtn} bg-rose-500/20 text-rose-300 hover:bg-rose-500/30`}
                                />
                              </form>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: STUDENTS & SECURITY */}
      {section === "students" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-12">
            <StudentSecurityPanel lessons={lessonOptions} />
          </div>
        </div>
      )}

      {/* SECTION 4: FINANCE, TEACHERS & EARNINGS (Bento 12-Col) */}
      {section === "finance" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {isAdmin && (
            <>
              <div className="lg:col-span-7">
                <AdminTeachersPanel
                  teachers={staffList}
                  pendingPayouts={pendingPayouts}
                  totalPlatformRevenue={totalPlatformRevenue}
                />
              </div>
              <div className="space-y-5 lg:col-span-5">
                {paymentRequestsSlot}
                {subscriptionsSlot}
              </div>
            </>
          )}
          <div className="lg:col-span-12">
            <TeacherEarningsPanel
              profile={teacherProfile}
              grossTotal={earningsSummary.grossTotal}
              platformFeeTotal={earningsSummary.platformFeeTotal}
              netTotal={earningsSummary.netTotal}
              availableBalance={earningsSummary.availableBalance}
              commissionRate={earningsSummary.commissionRate}
              salesCount={earningsSummary.salesCount}
              payouts={myPayouts}
            />
          </div>
        </div>
      )}

      {/* SECTION 5: SETTINGS (Admin Only — Summary + Slide-Over Drawer) */}
      {section === "settings" && isAdmin && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-6 backdrop-blur-xl lg:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  ملخص إعدادات المنصة الحالية
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  اضغط على زر التعديل لفتح نافذة الإعدادات الجانبية وتحديث القيم فوراً.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsDrawerOpen(true)}
                className="rounded-xl bg-[#F43F5E] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#E11D48]"
              >
                تعديل إعدادات المنصة ⚙
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-white/[0.08] bg-[#090A0F]/80 p-4">
                <p className="text-[11px] text-slate-400">اسم المنصة</p>
                <p className="mt-1 text-sm font-bold text-white">
                  {platformSettings.platform_name}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#090A0F]/80 p-4">
                <p className="text-[11px] text-slate-400">فودافون كاش</p>
                <p dir="ltr" className="mt-1 text-sm font-bold text-white">
                  {platformSettings.vodafone_cash_number || "غير محدد"}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#090A0F]/80 p-4">
                <p className="text-[11px] text-slate-400">إنستاباي</p>
                <p dir="ltr" className="mt-1 text-sm font-bold text-white">
                  {platformSettings.instapay_handle || "غير محدد"}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#090A0F]/80 p-4">
                <p className="text-[11px] text-slate-400">واتساب الدعم</p>
                <p dir="ltr" className="mt-1 text-sm font-bold text-white">
                  {platformSettings.support_whatsapp || "غير محدد"}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#090A0F]/80 p-4">
                <p className="text-[11px] text-slate-400">سقف الأجهزة الافتراضي</p>
                <p className="mt-1 text-sm font-bold text-emerald-300">
                  {platformSettings.default_max_devices} جهاز
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#090A0F]/80 p-4">
                <p className="text-[11px] text-slate-400">مشاهدات المحاضرة</p>
                <p className="mt-1 text-sm font-bold text-emerald-300">
                  {platformSettings.default_lecture_views} مشاهدة
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#090A0F]/80 p-4">
                <p className="text-[11px] text-slate-400">صلاحية المحاضرة</p>
                <p className="mt-1 text-sm font-bold text-emerald-300">
                  {platformSettings.default_lecture_validity_days} يوم
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER 1: ADD GRADE (Admin) */}
      {isAdmin && (
        <SlideOverDrawer
          open={gradeDrawerOpen}
          onClose={() => setGradeDrawerOpen(false)}
          title="إضافة سنة دراسية جديدة"
          subtitle="الثانوية العامة: أولى ثانوي / تانية ثانوي / تالتة ثانوي"
          widthClass="max-w-md"
        >
          <form
            action={async (fd) => {
              await addGrade(fd);
              setGradeDrawerOpen(false);
              router.refresh();
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                اسم السنة الدراسية
              </label>
              <input
                name="title"
                required
                placeholder="مثلاً: تالتة ثانوي"
                className={input}
              />
            </div>
            <SubmitButton
              idleLabel="حفظ السنة الدراسية"
              pendingLabel="جاري الحفظ..."
              className="w-full rounded-xl bg-[#F43F5E] py-2.5 text-xs font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-60"
            />
          </form>
        </SlideOverDrawer>
      )}

      {/* DRAWER 2: ADD COURSE */}
      <SlideOverDrawer
        open={courseDrawerOpen}
        onClose={() => setCourseDrawerOpen(false)}
        title="إضافة كورس جديد"
        subtitle="أضف كورساً جديداً داخل السنة الدراسية المختارة"
        widthClass="max-w-xl"
      >
        <form
          action={async (fd) => {
            await addCourse(fd);
            setCourseDrawerOpen(false);
            router.refresh();
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              السنة الدراسية
            </label>
            <select
              name="grade_id"
              required
              defaultValue={activeGradeId}
              className={input}
            >
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                اسم الكورس
              </label>
              <input
                name="title"
                required
                placeholder="مثلاً: الشهر الأول"
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                المادة
              </label>
              <input
                name="subject"
                placeholder="مثلاً: فيزياء، رياضيات"
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                اسم المدرّس (اختياري)
              </label>
              <input
                name="teacher_name"
                placeholder="اسم المدرّس"
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                السعر (0 = مجاني)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                name="price"
                defaultValue="0"
                className={input}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              الوصف (اختياري)
            </label>
            <input
              name="description"
              placeholder="وصف مختصر للكورس"
              className={input}
            />
          </div>
          <MediaUploadField
            name="cover_url"
            bucket="course-covers"
            folder={activeGradeId || "covers"}
            placeholder="لينك صورة الغلاف (اختياري)"
            label="أو اختر صورة من الجهاز:"
          />
          <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#090A0F] px-3.5 py-2.5 text-xs font-semibold text-slate-200">
            <input
              type="checkbox"
              name="enforce_sequential_gating"
              className="h-4 w-4 accent-[#F43F5E]"
            />
            تفعيل المسار الإلزامي (enforce_sequential_gating)
          </label>
          <SubmitButton
            idleLabel="إضافة الكورس"
            pendingLabel="جاري الإضافة..."
            className="w-full rounded-xl bg-[#F43F5E] py-2.5 text-xs font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-60"
          />
        </form>
      </SlideOverDrawer>

      {/* DRAWER 3: ADD LESSON */}
      {activeCourse && (
        <SlideOverDrawer
          open={lessonDrawerOpen}
          onClose={() => setLessonDrawerOpen(false)}
          title="إضافة محاضرة جديدة"
          subtitle={`الكورس: ${activeCourse.title}`}
          widthClass="max-w-2xl"
        >
          <form
            action={async (fd) => {
              await addLesson(fd);
              setLessonDrawerOpen(false);
              router.refresh();
            }}
            className="space-y-4"
          >
            <Hidden name="course_id" value={activeCourse.id} />

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  عنوان المحاضرة
                </label>
                <input
                  name="title"
                  required
                  placeholder="عنوان المحاضرة الجديدة"
                  className={input}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  اسم الوحدة (اختياري)
                </label>
                <input
                  name="unit_title"
                  placeholder="مثلاً: الوحدة الأولى"
                  className={input}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  مزوّد الفيديو (video_provider)
                </label>
                <select
                  name="video_provider"
                  value={newLessonProvider}
                  onChange={(e) => setNewLessonProvider(e.target.value)}
                  className={input}
                >
                  <option value="direct">رابط مباشر / HLS (direct)</option>
                  <option value="bunny">Bunny Stream محمي (bunny)</option>
                  <option value="youtube_free">
                    يوتيوب مجاني (youtube_free)
                  </option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  رابط الفيديو (HLS / YouTube / MP4)
                </label>
                <input
                  name="video_url"
                  type="text"
                  dir="ltr"
                  placeholder="https://..."
                  className={input}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/[0.06] p-3.5">
              <label className="mb-1.5 block text-xs font-bold text-indigo-300">
                رفع فيديو Bunny Stream عبر TUS
              </label>
              <BunnyUploadField
                name="bunny_video_id"
                titleHint={activeCourse.title}
                onUploaded={() => setNewLessonProvider("bunny")}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  المدة (ثانية)
                </label>
                <input
                  name="duration_seconds"
                  type="number"
                  min={0}
                  defaultValue="0"
                  className={input}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  حد المشاهدات (1-100)
                </label>
                <input
                  name="max_views"
                  type="number"
                  min={1}
                  max={100}
                  placeholder="افتراضي"
                  className={input}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  الصلاحية (أيام)
                </label>
                <input
                  name="validity_days"
                  type="number"
                  min={1}
                  max={365}
                  placeholder="افتراضي"
                  className={input}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  جدولة النشر (توقيت القاهرة)
                </label>
                <input
                  name="publish_at"
                  type="datetime-local"
                  dir="ltr"
                  className={input}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  أقل نسبة مشاهدة لفتح التالي (%)
                </label>
                <input
                  name="min_watch_percent_to_unlock_next"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue="75"
                  className={input}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  الاختبار الإلزامي لفتح التالي
                </label>
                <select name="required_quiz_id" defaultValue="" className={input}>
                  <option value="">بدون اختبار إلزامي</option>
                  {availableQuizzes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  عنوان الواجب (اختياري)
                </label>
                <input
                  name="homework_title"
                  placeholder="عنوان الواجب"
                  className={input}
                />
              </div>
            </div>

            <MediaUploadField
              name="homework_url"
              bucket="lesson-homework"
              folder={activeCourse.id}
              placeholder="لينك ملف الواجب (اختياري)"
              label="أو ارفع ملف واجب من الجهاز:"
            />

            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <input
                  type="checkbox"
                  name="is_free"
                  className="h-4 w-4 accent-[#F43F5E]"
                />
                محاضرة تجريبية (مجانية)
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <input
                  type="checkbox"
                  name="require_homework_submission"
                  className="h-4 w-4 accent-[#F43F5E]"
                />
                إلزامية تسليم الواجب لفتح التالي
              </label>
            </div>

            <SubmitButton
              idleLabel="إضافة المحاضرة"
              pendingLabel="جاري الإضافة..."
              className="w-full rounded-xl bg-[#F43F5E] py-2.5 text-xs font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-60"
            />
          </form>
        </SlideOverDrawer>
      )}

      {/* DRAWER 4: PLATFORM SETTINGS (Admin) */}
      {isAdmin && (
        <SlideOverDrawer
          open={settingsDrawerOpen}
          onClose={() => setSettingsDrawerOpen(false)}
          title="إعدادات المنصة العامة"
          subtitle="تعديل بيانات الدفع اليدوي والدعم والقيود الافتراضية"
          widthClass="max-w-xl"
        >
          <PlatformSettingsForm settings={platformSettings} embedded />
        </SlideOverDrawer>
      )}

      {/* DRAWER 5: RENAME / REMOVE UNIT */}
      {activeCourse && (
        <SlideOverDrawer
          open={unitDrawerOpen}
          onClose={() => setUnitDrawerOpen(false)}
          title={`تعديل الوحدة: ${editingUnitOld}`}
          subtitle="إعادة تسمية الوحدة لجميع الحصص المرتبطة بها أو إزالة التجميع"
          widthClass="max-w-md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startMutation(async () => {
                const res = await renameUnitAction({
                  course_id: activeCourse.id,
                  old_unit_title: editingUnitOld,
                  new_unit_title: editingUnitNew.trim() || null,
                });
                if (res.ok) {
                  setUnitDrawerOpen(false);
                  showToast("تم تحديث الوحدة بنجاح ✓");
                  router.refresh();
                }
              });
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                اسم الوحدة الجديد (اتركه فارغاً لفك تجميع الوحدة)
              </label>
              <input
                value={editingUnitNew}
                onChange={(e) => setEditingUnitNew(e.target.value)}
                placeholder="اسم الوحدة"
                className={input}
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isMutating}
                className="flex-1 rounded-xl bg-[#F43F5E] py-2.5 text-xs font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-50"
              >
                حفظ اسم الوحدة
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={() => {
                  startMutation(async () => {
                    const res = await renameUnitAction({
                      course_id: activeCourse.id,
                      old_unit_title: editingUnitOld,
                      new_unit_title: null,
                    });
                    if (res.ok) {
                      setUnitDrawerOpen(false);
                      showToast("تم فك تجميع الوحدة ✓");
                      router.refresh();
                    }
                  });
                }}
                className="rounded-xl bg-rose-500/20 px-4 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/30"
              >
                حذف التجميع
              </button>
            </div>
          </form>
        </SlideOverDrawer>
      )}
    </AdminShell>
  );
}
