import { Suspense } from "react";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/dal";
import AdminShell from "@/app/components/AdminShell";
import CommunityModerationClient, {
  type ForumPostItem,
  type ForumReplyItem,
} from "./CommunityModerationClient";

async function CommunityContent() {
  await connection();
  const { supabase, userId, isAdmin, profile } = await requireTeacher({
    redirectOnFail: true,
  });

  const [{ data: allCourses }, { data: postRows }, { data: replyRows }] =
    await Promise.all([
      supabase.from("courses").select("id, title, instructor_id"),
      supabase
        .from("forum_posts")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("forum_replies")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(1000),
    ]);

  const myCourseIds = new Set(
    (allCourses ?? [])
      .filter((c) => isAdmin || c.instructor_id === userId)
      .map((c) => c.id as string)
  );
  const courseTitleMap = new Map(
    (allCourses ?? []).map((c) => [c.id as string, c.title as string])
  );

  const visiblePosts = (postRows ?? []).filter((p) => {
    if (isAdmin) return true;
    if (p.teacher_id === userId) return true;
    if (p.course_id && myCourseIds.has(p.course_id as string)) return true;
    return false;
  });

  const visiblePostIds = new Set(visiblePosts.map((p) => p.id as string));
  const visibleReplies = (replyRows ?? []).filter((r) =>
    visiblePostIds.has(r.post_id as string)
  );

  const authorIds = Array.from(
    new Set([
      ...visiblePosts.map((p) => p.user_id as string),
      ...visibleReplies.map((r) => r.user_id as string),
    ])
  );

  const { data: profiles } = authorIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name, role, student_code")
        .in("id", authorIds)
    : {
        data: [] as {
          id: string;
          full_name: string | null;
          role: string | null;
          student_code: string | null;
        }[],
      };

  const profileMap = new Map(
    (profiles ?? []).map((pr) => [
      pr.id as string,
      {
        full_name: (pr.full_name as string | null) || "مستخدم",
        role: (pr.role as string | null) || "student",
        student_code: (pr.student_code as string | null) ?? null,
      },
    ])
  );

  const repliesByPost = new Map<string, ForumReplyItem[]>();
  for (const r of visibleReplies) {
    const author = profileMap.get(r.user_id as string);
    const item: ForumReplyItem = {
      id: r.id as string,
      post_id: r.post_id as string,
      user_id: r.user_id as string,
      author_name: author?.full_name ?? "مستخدم",
      author_role: author?.role ?? "student",
      body: (r.body as string) ?? "",
      is_accepted: Boolean(r.is_accepted),
      created_at: (r.created_at as string) ?? "",
    };
    const list = repliesByPost.get(item.post_id) ?? [];
    list.push(item);
    repliesByPost.set(item.post_id, list);
  }

  const posts: ForumPostItem[] = visiblePosts.map((p) => {
    const author = profileMap.get(p.user_id as string);
    return {
      id: p.id as string,
      teacher_id: (p.teacher_id as string | null) ?? null,
      course_id: (p.course_id as string | null) ?? null,
      course_title: p.course_id
        ? courseTitleMap.get(p.course_id as string) ?? null
        : null,
      user_id: p.user_id as string,
      author_name: author?.full_name ?? "طالب",
      author_code: author?.student_code ?? null,
      title: (p.title as string) ?? "سؤال",
      body: (p.body as string) ?? "",
      is_pinned: Boolean(p.is_pinned),
      is_resolved: Boolean(p.is_resolved),
      created_at: (p.created_at as string) ?? "",
      replies: repliesByPost.get(p.id as string) ?? [],
    };
  });

  return (
    <AdminShell
      activeRoute="/community"
      isAdmin={isAdmin}
      staffName={profile.full_name || "عضو هيئة التدريس"}
      pageTitle="منتدى الطلاب والأسئلة"
      pageSubtitle="الرد على استفسارات الطلاب، تثبيت المنشورات، واعتماد الإجابات النموذجية"
    >
      <CommunityModerationClient posts={posts} />
    </AdminShell>
  );
}

function CommunitySkeleton() {
  return (
    <div className="min-h-screen bg-[#090A0F] p-8">
      <div className="mx-auto max-w-[1600px] space-y-5">
        <div className="h-16 animate-pulse rounded-2xl border border-white/[0.08] bg-[#11131C]" />
        <div className="h-96 animate-pulse rounded-2xl border border-white/[0.08] bg-[#11131C]" />
      </div>
    </div>
  );
}

export default function CommunityPage() {
  return (
    <Suspense fallback={<CommunitySkeleton />}>
      <CommunityContent />
    </Suspense>
  );
}
