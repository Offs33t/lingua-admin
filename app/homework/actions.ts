"use server";

import { revalidatePath } from "next/cache";
import { requireTeacher } from "@/lib/auth/dal";
import { homeworkReviewSchema, uuidSchema } from "@/lib/validation";

export async function getHomeworkSignedUrlAction(
  submissionId: string
): Promise<{ ok: boolean; url?: string; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = uuidSchema.safeParse(submissionId);
    if (!parsed.success) {
      return { ok: false, error: "معرّف التسليم غير صالح." };
    }

    const { data: sub, error: subErr } = await supabase
      .from("homework_submissions")
      .select("id, lesson_id, submission_path")
      .eq("id", parsed.data)
      .single();

    if (subErr || !sub) {
      return { ok: false, error: "تسليم الواجب غير موجود." };
    }

    if (!isAdmin) {
      const { data: lesson } = await supabase
        .from("lessons")
        .select("course_id")
        .eq("id", sub.lesson_id)
        .single();
      if (!lesson) {
        return { ok: false, error: "المحاضرة غير موجودة." };
      }
      const { data: course } = await supabase
        .from("courses")
        .select("instructor_id")
        .eq("id", lesson.course_id)
        .single();
      if (!course || course.instructor_id !== userId) {
        return { ok: false, error: "غير مصرّح لك بفتح ملف هذا الواجب." };
      }
    }

    const storagePath = String(sub.submission_path ?? "").trim();
    if (!storagePath) {
      return { ok: false, error: "مسار ملف الواجب غير متوفر." };
    }

    const { data: signed, error: signErr } = await supabase.storage
      .from("student-homework-submissions")
      .createSignedUrl(storagePath, 300);

    if (signErr || !signed?.signedUrl) {
      return {
        ok: false,
        error: `تعذر إنشاء رابط آمن للملف: ${signErr?.message ?? "خطأ غير معروف"}`,
      };
    }

    return { ok: true, url: signed.signedUrl };
  } catch (err) {
    console.error("getHomeworkSignedUrlAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function reviewHomeworkAction(input: {
  submission_id: string;
  status: "approved" | "needs_revision";
  grade: number | null;
  feedback?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = homeworkReviewSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "بيانات المراجعة غير صالحة.",
      };
    }

    const { data, error } = await supabase.rpc("teacher_review_homework", {
      p_submission_id: parsed.data.submission_id,
      p_status: parsed.data.status,
      p_grade: parsed.data.grade,
      p_feedback: parsed.data.feedback || null,
    });

    if (error) {
      return { ok: false, error: `تعذر حفظ المراجعة: ${error.message}` };
    }

    const res = data as { ok?: boolean; error?: string } | null;
    if (!res?.ok) {
      return { ok: false, error: res?.error ?? "تعذر حفظ المراجعة." };
    }

    revalidatePath("/homework");
    return { ok: true };
  } catch (err) {
    console.error("reviewHomeworkAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function reopenHomeworkSubmissionAction(
  submissionId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(submissionId);
    if (!parsed.success) return { ok: false, error: "معرّف التسليم غير صالح." };

    const { error } = await supabase
      .from("homework_submissions")
      .update({
        status: "submitted",
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/homework");
    return { ok: true };
  } catch (err) {
    console.error("reopenHomeworkSubmissionAction error:", err);
    return { ok: false, error: "تعذر إعادة فتح التسليم." };
  }
}

export async function deleteHomeworkSubmissionAction(
  submissionId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(submissionId);
    if (!parsed.success) return { ok: false, error: "معرّف التسليم غير صالح." };

    const { error } = await supabase
      .from("homework_submissions")
      .delete()
      .eq("id", parsed.data);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/homework");
    return { ok: true };
  } catch (err) {
    console.error("deleteHomeworkSubmissionAction error:", err);
    return { ok: false, error: "تعذر حذف التسليم." };
  }
}
