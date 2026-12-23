import { Suspense } from "react";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/dal";
import AdminShell from "@/app/components/AdminShell";
import LinguaBrandMotion from "@/components/LinguaBrandMotion";
import EventsManagerClient, {
  type EventCourseOption,
  type EventRegistrant,
  type PlatformEventItem,
} from "./EventsManagerClient";
import type { PlatformEventType } from "./actions";

async function EventsContent() {
  await connection();
  const { supabase, userId, isAdmin, profile } = await requireTeacher({
    redirectOnFail: true,
  });

  const [{ data: allCourses }, { data: eventRows }, { data: regRows }] =
    await Promise.all([
      supabase
        .from("courses")
        .select("id, title, instructor_id")
        .order("sort_order")
        .order("created_at"),
      supabase
        .from("platform_events")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("event_registrations")
        .select("event_id, user_id, created_at")
        .order("created_at", { ascending: false })
        .limit(1000),
    ]);

  const courses: EventCourseOption[] = (allCourses ?? [])
    .filter((c) => isAdmin || c.instructor_id === userId)
    .map((c) => ({ id: c.id as string, title: c.title as string }));

  const courseTitleMap = new Map(
    (allCourses ?? []).map((c) => [c.id as string, c.title as string])
  );

  const visibleEvents = (eventRows ?? []).filter(
    (ev) => isAdmin || ev.teacher_id === userId || ev.teacher_id === null
  );
  const visibleEventIds = new Set(visibleEvents.map((e) => e.id as string));

  const visibleRegs = (regRows ?? []).filter((r) =>
    visibleEventIds.has(r.event_id as string)
  );
  const studentIds = Array.from(
    new Set(visibleRegs.map((r) => r.user_id as string))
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

  const regsByEvent = new Map<string, EventRegistrant[]>();
  for (const r of visibleRegs) {
    const st = studentMap.get(r.user_id as string);
    const list = regsByEvent.get(r.event_id as string) ?? [];
    list.push({
      user_id: r.user_id as string,
      full_name: st?.full_name ?? "طالب",
      student_code: st?.student_code ?? null,
      created_at: (r.created_at as string) ?? "",
    });
    regsByEvent.set(r.event_id as string, list);
  }

  const events: PlatformEventItem[] = visibleEvents.map((ev) => ({
    id: ev.id as string,
    teacher_id: (ev.teacher_id as string | null) ?? null,
    course_id: (ev.course_id as string | null) ?? null,
    course_title: ev.course_id
      ? courseTitleMap.get(ev.course_id as string) ?? null
      : null,
    title: (ev.title as string) ?? "فعالية",
    description: (ev.description as string) ?? "",
    event_type: (ev.event_type as PlatformEventType) ?? "announcement",
    cover_url: (ev.cover_url as string | null) ?? null,
    starts_at: (ev.starts_at as string | null) ?? null,
    ends_at: (ev.ends_at as string | null) ?? null,
    action_url: (ev.action_url as string | null) ?? null,
    action_label: (ev.action_label as string | null) ?? null,
    is_pinned: Boolean(ev.is_pinned),
    is_active: Boolean(ev.is_active),
    sort_order: Number(ev.sort_order ?? 0),
    created_at: (ev.created_at as string) ?? "",
    registrants: regsByEvent.get(ev.id as string) ?? [],
  }));

  return (
    <AdminShell
      activeRoute="/events"
      isAdmin={isAdmin}
      staffName={profile.full_name || "عضو هيئة التدريس"}
      pageTitle="الفعاليات والتحديات والإعلانات"
      pageSubtitle="إدارة المراجعات اللايف، التحديات الأسبوعية، المسابقات، ومتابعة المسجلين"
    >
      <EventsManagerClient events={events} courses={courses} />
    </AdminShell>
  );
}

function EventsSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090A0F] p-8">
      <LinguaBrandMotion variant="loader" label="جاري تحميل الفعاليات والتحديات..." />
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<EventsSkeleton />}>
      <EventsContent />
    </Suspense>
  );
}
