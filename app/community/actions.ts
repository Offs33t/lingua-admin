"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTeacher } from "@/lib/auth/dal";
import { uuidSchema } from "@/lib/validation";

const replySchema = z.object({
  post_id: uuidSchema,
  body: z
    .string()
    .trim()
    .min(2, "اكتب رداً لا يقل عن حرفين.")
    .max(5000, "الرد طويل جداً."),
});

const togglePostFlagSchema = z.object({
  post_id: uuidSchema,
  value: z.boolean(),
});

const toggleReplyFlagSchema = z.object({
  reply_id: uuidSchema,
  value: z.boolean(),
});

async function assertCanModeratePost(
  supabase: Awaited<ReturnType<typeof requireTeacher>>["supabase"],
  userId: string,
  isAdmin: boolean,
  postId: string
): Promise<
  | {
      ok: true;
      post: {
        id: string;
        user_id: string;
        teacher_id: string | null;
        course_id: string | null;
        title: string;
      };
    }
  | { ok: false; error: string }
> {
  const { data: post, error } = await supabase
    .from("forum_posts")
    .select("id, user_id, teacher_id, course_id, title")
    .eq("id", postId)
    .single();

  if (error || !post) {
    return { ok: false, error: "المنشور غير موجود." };
  }

  if (isAdmin || post.teacher_id === userId) {
    return { ok: true, post };
  }

  if (post.course_id) {
    const { data: course } = await supabase
      .from("courses")
      .select("instructor_id")
      .eq("id", post.course_id)
      .maybeSingle();
    if (course?.instructor_id === userId) {
      return { ok: true, post };
    }
  }

  return { ok: false, error: "غير مصرّح لك بإدارة هذا المنشور." };
}

export async function replyToForumPostAction(input: {
  post_id: string;
  body: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = replySchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "بيانات الرد غير صالحة.",
      };
    }

    const access = await assertCanModeratePost(
      supabase,
      userId,
      isAdmin,
      parsed.data.post_id
    );
    if (!access.ok) return { ok: false, error: access.error };

    const { error: replyErr } = await supabase.from("forum_replies").insert({
      post_id: parsed.data.post_id,
      user_id: userId,
      body: parsed.data.body,
    });

    if (replyErr) {
      return { ok: false, error: `تعذر إرسال الرد: ${replyErr.message}` };
    }

    // Notify question author immediately
    if (access.post.user_id && access.post.user_id !== userId) {
      const preview =
        parsed.data.body.length > 140
          ? `${parsed.data.body.slice(0, 140)}...`
          : parsed.data.body;
      const { error: notifErr } = await supabase.from("notifications").insert({
        user_id: access.post.user_id,
        title: "ردّ المدرس على سؤالك ✓",
        body: `ردّ المدرس على سؤالك "${access.post.title}": ${preview}`,
        kind: "info",
        link: "/community",
      });
      if (notifErr) {
        console.error("forum reply notification insert error:", notifErr.message);
      }
    }

    revalidatePath("/community");
    return { ok: true };
  } catch (err) {
    console.error("replyToForumPostAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function toggleForumPostPinAction(input: {
  post_id: string;
  value: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = togglePostFlagSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "بيانات غير صالحة." };

    const access = await assertCanModeratePost(
      supabase,
      userId,
      isAdmin,
      parsed.data.post_id
    );
    if (!access.ok) return { ok: false, error: access.error };

    const { error } = await supabase
      .from("forum_posts")
      .update({ is_pinned: parsed.data.value })
      .eq("id", parsed.data.post_id);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/community");
    return { ok: true };
  } catch (err) {
    console.error("toggleForumPostPinAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function toggleForumPostResolvedAction(input: {
  post_id: string;
  value: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = togglePostFlagSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "بيانات غير صالحة." };

    const access = await assertCanModeratePost(
      supabase,
      userId,
      isAdmin,
      parsed.data.post_id
    );
    if (!access.ok) return { ok: false, error: access.error };

    const { error } = await supabase
      .from("forum_posts")
      .update({ is_resolved: parsed.data.value })
      .eq("id", parsed.data.post_id);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/community");
    return { ok: true };
  } catch (err) {
    console.error("toggleForumPostResolvedAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function toggleForumReplyAcceptedAction(input: {
  reply_id: string;
  value: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = toggleReplyFlagSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "بيانات غير صالحة." };

    const { data: reply } = await supabase
      .from("forum_replies")
      .select("id, post_id")
      .eq("id", parsed.data.reply_id)
      .single();

    if (!reply) return { ok: false, error: "الرد غير موجود." };

    const access = await assertCanModeratePost(
      supabase,
      userId,
      isAdmin,
      reply.post_id as string
    );
    if (!access.ok) return { ok: false, error: access.error };

    const { error } = await supabase
      .from("forum_replies")
      .update({ is_accepted: parsed.data.value })
      .eq("id", parsed.data.reply_id);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/community");
    return { ok: true };
  } catch (err) {
    console.error("toggleForumReplyAcceptedAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function deleteForumPostAction(
  postId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = uuidSchema.safeParse(postId);
    if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

    const access = await assertCanModeratePost(
      supabase,
      userId,
      isAdmin,
      parsed.data
    );
    if (!access.ok) return { ok: false, error: access.error };

    const { error } = await supabase
      .from("forum_posts")
      .delete()
      .eq("id", parsed.data);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/community");
    return { ok: true };
  } catch (err) {
    console.error("deleteForumPostAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function deleteForumReplyAction(
  replyId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = uuidSchema.safeParse(replyId);
    if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

    const { data: reply } = await supabase
      .from("forum_replies")
      .select("id, post_id")
      .eq("id", parsed.data)
      .single();

    if (!reply) return { ok: false, error: "الرد غير موجود." };

    const access = await assertCanModeratePost(
      supabase,
      userId,
      isAdmin,
      reply.post_id as string
    );
    if (!access.ok) return { ok: false, error: access.error };

    const { error } = await supabase
      .from("forum_replies")
      .delete()
      .eq("id", parsed.data);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/community");
    return { ok: true };
  } catch (err) {
    console.error("deleteForumReplyAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}
