import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AuthBackground from "./components/AuthBackground";
import LogoutButton from "./LogoutButton";
import EditToggle from "./EditToggle";
import MediaUploadField from "./MediaUploadField";
import ConfirmDeleteButton from "./ConfirmDeleteButton";
import {
  addGrade,
  addCourse,
  addLesson,
  togglePublish,
  toggleFree,
  togglePrerequisite,
  deleteItem,
  moveItem,
} from "./actions";
import { connection } from "next/server";
import SubscriptionsPanel from "./SubscriptionsPanel";
import PaymentRequests from "./PaymentRequests";
import TeacherEarningsPanel, { type TeacherPayoutItem } from "./TeacherEarningsPanel";
import AdminTeachersPanel, {
  type PendingPayout,
  type StaffMember,
} from "./AdminTeachersPanel";

const input =
  "w-full rounded-xl border border-white/10 bg-[#121520] px-3 py-2 text-sm text-white placeholder:text-gray-400 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";
const smallBtn =
  "rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95";

function Hidden({ name, value }: { name: string; value: string | boolean }) {
  return <input type="hidden" name={name} value={String(value)} />;
}

function MoveButtons({ table, id }: { table: "courses" | "lessons"; id: string }) {
  return (
    <div className="flex gap-1">
      {(["up", "down"] as const).map((dir) => (
        <form key={dir} action={moveItem}>
          <Hidden name="table" value={table} />
          <Hidden name="id" value={id} />
          <Hidden name="dir" value={dir} />
          <button
            aria-label={dir === "up" ? "لفوق" : "لتحت"}
            className={`${smallBtn} bg-white/10 text-gray-200 hover:bg-white/20`}
          >
            {dir === "up" ? "↑" : "↓"}
          </button>
        </form>
      ))}
    </div>
  );
}

async function TeacherContent() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, specialty, bio, avatar_url, commission_rate")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "teacher" && profile?.role !== "admin") {
    redirect("/login");
  }

  const isAdmin = profile.role === "admin";

  const [
    { data: grades },
    { data: allCourses },
    { data: lessons },
    { data: earningsRows },
    { data: payoutRows },
    { data: staffProfiles },
  ] = await Promise.all([
    supabase.from("grades").select("*").order("sort_order").order("created_at"),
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
  ]);

  const courses = isAdmin
    ? (allCourses ?? [])
    : (allCourses ?? []).filter((c) => c.instructor_id === user.id);

  // My earnings summary
  const myEarnings = (earningsRows ?? []).filter((e) => e.teacher_id === user.id);
  const grossTotal = Math.round(
    myEarnings.reduce((s, e) => s + Number(e.gross_amount ?? 0), 0) * 100
  ) / 100;
  const platformFeeTotal = Math.round(
    myEarnings.reduce((s, e) => s + Number(e.platform_fee ?? 0), 0) * 100
  ) / 100;
  const netTotal = Math.round(
    myEarnings.reduce((s, e) => s + Number(e.teacher_net ?? 0), 0) * 100
  ) / 100;

  const myPayouts: TeacherPayoutItem[] = (payoutRows ?? [])
    .filter((p) => p.teacher_id === user.id)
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
  const availableBalance = Math.max(0, Math.round((netTotal - myOut) * 100) / 100);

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
          course_count: (allCourses ?? []).filter((c) => c.instructor_id === sid).length,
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
      (earningsRows ?? []).reduce((s, e) => s + Number(e.platform_fee ?? 0), 0) *
        100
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
    <div className="mt-8 space-y-8 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/10 bg-[#161926]/95 px-6 py-4 shadow-lg">
        <div>
          <p className="text-xs text-gray-400">مرحباً بك</p>
          <p className="text-lg font-bold text-white">
            أ. {(profile.full_name as string | null) || "عضو هيئة التدريس"}
          </p>
        </div>
        <span
          className={`rounded-full px-4 py-1 text-xs font-bold ${
            isAdmin
              ? "bg-emerald-500/20 text-emerald-300"
              : "bg-brand/20 text-brand"
          }`}
        >
          {isAdmin ? "صلاحية الإدارة الكاملة (Admin)" : "حساب مدرس (كورساتك فقط)"}
        </span>
      </div>

      {isAdmin && (
        <>
          <AdminTeachersPanel
            teachers={staffList}
            pendingPayouts={pendingPayouts}
            totalPlatformRevenue={totalPlatformRevenue}
          />
          <PaymentRequests />
          <SubscriptionsPanel />
        </>
      )}

      <TeacherEarningsPanel
        profile={{
          full_name: (profile.full_name as string | null) ?? "",
          specialty: (profile.specialty as string | null) ?? "",
          bio: (profile.bio as string | null) ?? "",
          avatar_url: (profile.avatar_url as string | null) ?? "",
        }}
        grossTotal={grossTotal}
        platformFeeTotal={platformFeeTotal}
        netTotal={netTotal}
        availableBalance={availableBalance}
        commissionRate={Number(profile.commission_rate ?? 20)}
        salesCount={myEarnings.length}
        payouts={myPayouts}
      />

      {isAdmin && (
        <form
          action={addGrade}
          className="flex gap-3 rounded-3xl border border-white/10 bg-[#161926]/95 p-5 shadow-lg"
        >
          <input
            name="title"
            required
            placeholder="سنة جديدة (مثلاً: تالتة إعدادي / تالتة ثانوي)"
            className={input}
          />
          <button className="btn-shine shrink-0 rounded-full bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-dark active:scale-95">
            إضافة سنة
          </button>
        </form>
      )}

      {(grades ?? []).length === 0 && (
        <p className="text-center text-gray-400">
          {isAdmin
            ? "ابدأ بإضافة سنة دراسية."
            : "لم تضف الإدارة سنوات دراسية بعد."}
        </p>
      )}

      {(grades ?? []).map((g) => {
        const gradeCourses = courses.filter((c) => c.grade_id === g.id);
        return (
          <section
            key={g.id}
            className="rounded-3xl border border-white/10 bg-[#161926]/95 p-6 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">{g.title}</h2>
              {isAdmin && (
                <form action={deleteItem}>
                  <Hidden name="table" value="grades" />
                  <Hidden name="id" value={g.id} />
                  <ConfirmDeleteButton
                    label="حذف السنة"
                    confirmMessage={`هل أنت متأكد من حذف "${g.title}" وكل الكورسات والمحاضرات المرتبطة بها؟`}
                    className={`${smallBtn} bg-rose-500/20 text-rose-300 hover:bg-rose-500/30`}
                  />
                </form>
              )}
            </div>

            <form
              action={addCourse}
              className="mt-4 grid gap-3 rounded-2xl border border-white/10 bg-[#1e2235] p-4 md:grid-cols-2"
            >
              <Hidden name="grade_id" value={g.id} />
              <input
                name="title"
                required
                placeholder="اسم الكورس (مثلاً: الشهر الأول)"
                className={input}
              />
              <input
                name="subject"
                placeholder="المادة (مثلاً: فيزياء، رياضيات، عربي)"
                className={input}
              />
              <input
                name="teacher_name"
                placeholder="اسم المدرّس (اختياري)"
                className={input}
              />
              <input
                type="number"
                step="0.01"
                min="0"
                name="price"
                defaultValue="0"
                placeholder="سعر الكورس (0 = مجاني)"
                className={input}
              />
              <input
                name="description"
                placeholder="وصف (اختياري)"
                className={input}
              />
              <MediaUploadField
                name="cover_url"
                bucket="course-covers"
                folder={g.id}
                accept="image/*"
                placeholder="لينك صورة الغلاف (اختياري)"
                label="أو اختر صورة من الجهاز:"
              />
              <button
                className={`${smallBtn} bg-brand py-2.5 text-white hover:bg-brand-dark md:col-span-2`}
              >
                إضافة كورس
              </button>
            </form>

            <div className="mt-5 space-y-4">
              {gradeCourses.map((c) => {
                const courseLessons = (lessons ?? []).filter((l) => l.course_id === c.id);
                const coursePrice = Number(c.price ?? 0);
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-white/10 bg-[#1e2235] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {c.cover_url && (
                          <img
                            src={c.cover_url}
                            alt={c.title}
                            className="h-14 w-20 shrink-0 rounded-xl border border-white/10 object-cover"
                          />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-white">{c.title}</h3>
                            {c.subject && (
                              <span className="rounded-full bg-brand/20 px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                                {c.subject}
                              </span>
                            )}
                            <span className="rounded-full border border-white/10 bg-[#121520] px-2.5 py-0.5 text-[11px] font-bold text-gray-200">
                              {coursePrice > 0 ? `${coursePrice} ج.م` : "مجاني"}
                            </span>
                          </div>
                          {c.teacher_name && (
                            <p className="mt-0.5 text-xs font-medium text-brand">
                              أ. {c.teacher_name}
                            </p>
                          )}
                          {c.description && (
                            <p className="mt-0.5 text-xs text-gray-400">{c.description}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <MoveButtons table="courses" id={c.id} />
                        <EditToggle
                          table="courses"
                          id={c.id}
                          title={c.title}
                          description={c.description}
                          subject={c.subject}
                          teacherName={c.teacher_name}
                          price={coursePrice}
                          coverUrl={c.cover_url}
                        />
                        <form action={togglePublish}>
                          <Hidden name="table" value="courses" />
                          <Hidden name="id" value={c.id} />
                          <Hidden name="current" value={c.is_published} />
                          <button
                            className={`${smallBtn} ${
                              c.is_published
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-white/10 text-gray-300"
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

                    <ul className="mt-3 space-y-2">
                      {courseLessons.map((l) => (
                        <li
                          key={l.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141826] px-3 py-2 text-sm"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-white">{l.title}</span>
                            {l.video_url ? (
                              <span className="ms-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                                فيديو ✓
                              </span>
                            ) : (
                              <span className="ms-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                                بدون فيديو
                              </span>
                            )}
                            {l.unit_title && (
                              <span className="ms-1 rounded-full bg-indigo-500/20 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
                                {l.unit_title}
                              </span>
                            )}
                            {l.homework_url && (
                              <span className="ms-1 rounded-full bg-brand/20 px-2 py-0.5 text-[11px] font-semibold text-brand">
                                واجب مرفق ✓
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <MoveButtons table="lessons" id={l.id} />
                            <EditToggle
                              table="lessons"
                              id={l.id}
                              title={l.title}
                              description={l.description}
                              unitTitle={l.unit_title}
                              videoUrl={l.video_url}
                              homeworkTitle={l.homework_title}
                              homeworkUrl={l.homework_url}
                            />
                            <form action={toggleFree}>
                              <Hidden name="id" value={l.id} />
                              <Hidden name="current" value={l.is_free} />
                              <button
                                className={`${smallBtn} ${
                                  l.is_free
                                    ? "bg-brand text-white"
                                    : "bg-white/10 text-gray-200"
                                }`}
                              >
                                {l.is_free ? "تجريبي" : "مدفوع"}
                              </button>
                            </form>
                            <form action={togglePrerequisite}>
                              <Hidden name="id" value={l.id} />
                              <Hidden
                                name="current"
                                value={Boolean(l.require_previous_completion)}
                              />
                              <button
                                className={`${smallBtn} ${
                                  l.require_previous_completion
                                    ? "bg-amber-500/20 text-amber-300"
                                    : "bg-white/10 text-gray-300"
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
                                    : "bg-white/10 text-gray-300"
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
                        </li>
                      ))}
                    </ul>

                    <form
                      action={addLesson}
                      className="mt-3 grid gap-2 rounded-xl border border-white/10 bg-[#141826]/90 p-3 md:grid-cols-2"
                    >
                      <Hidden name="course_id" value={c.id} />
                      <input name="title" required placeholder="عنوان المحاضرة الجديدة" className={input} />
                      <input
                        name="unit_title"
                        placeholder="اسم الوحدة (مثلاً: الوحدة الأولى - اختياري)"
                        className={input}
                      />
                      <input
                        name="video_url"
                        type="text"
                        dir="ltr"
                        placeholder="رابط الفيديو (Bunny Stream / HLS .m3u8 / YouTube / MP4)"
                        className={input}
                      />
                      <input
                        name="homework_title"
                        placeholder="عنوان الواجب (اختياري)"
                        className={input}
                      />
                      <MediaUploadField
                        name="homework_url"
                        bucket="lesson-homework"
                        folder={c.id}
                        placeholder="لينك ملف الواجب (اختياري)"
                        label="أو ارفع ملف واجب من الجهاز:"
                      />
                      <label className="flex items-center gap-2 text-xs font-semibold text-gray-200">
                        <input
                          type="checkbox"
                          name="is_free"
                          className="h-4 w-4 accent-[#d64561]"
                        />
                        تجريبية
                      </label>
                      <button className={`${smallBtn} bg-brand py-2 text-white hover:bg-brand-dark md:col-span-2`}>
                        إضافة محاضرة
                      </button>
                    </form>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function TeacherSkeleton() {
  return (
    <div className="mt-8 space-y-6">
      <div className="h-20 animate-pulse rounded-3xl bg-white/10" />
      <div className="h-64 animate-pulse rounded-3xl bg-white/10" />
    </div>
  );
}

export default function TeacherPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0c0e16] text-white">
      <AuthBackground />
      <div className="mx-auto max-w-4xl px-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="font-display text-3xl font-semibold text-brand">
              Lingua
            </span>
            <span className="rounded-full bg-brand/15 px-4 py-1 text-sm font-semibold text-brand">
              لوحة الإدارة والمدرسين
            </span>
          </div>
          <LogoutButton />
        </div>

        <Suspense fallback={<TeacherSkeleton />}>
          <TeacherContent />
        </Suspense>
      </div>
    </main>
  );
}