"use server";

import { revalidatePath } from "next/cache";
import { requireTeacher } from "@/lib/auth/dal";
import {
  lessonExtensionSchema,
  lessonOverrideSchema,
  studentSecurityUpdateSchema,
  uuidSchema,
} from "@/lib/validation";

export type StudentDeviceRow = {
  id: string;
  device_label: string;
  os_family: string | null;
  device_type: string | null;
  first_seen_at: string;
  last_seen_at: string;
  is_revoked: boolean;
};

export type StudentOverrideRow = {
  lesson_id: string;
  lesson_title: string;
  reason: string | null;
  created_at: string;
};

export type SearchedStudent = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  parent_phone: string | null;
  student_code: string | null;
  max_devices: number;
  is_banned: boolean;
  ban_reason: string | null;
  device_resets_count: number;
  devices: StudentDeviceRow[];
  overrides: StudentOverrideRow[];
};

export async function searchStudentsAction(query: string): Promise<{
  ok: boolean;
  students?: SearchedStudent[];
  error?: string;
}> {
  try {
    const { supabase } = await requireTeacher();
    const trimmed = String(query ?? "").trim().slice(0, 120);

    const { data, error } = await supabase.rpc("teacher_search_students", {
      p_query: trimmed,
    });

    if (error) {
      return { ok: false, error: `تعذر البحث: ${error.message}` };
    }

    const res = data as {
      ok?: boolean;
      students?: SearchedStudent[];
      error?: string;
    } | null;

    if (!res?.ok) {
      return { ok: false, error: res?.error ?? "تعذر جلب بيانات الطلاب." };
    }

    return { ok: true, students: res.students ?? [] };
  } catch (err) {
    console.error("searchStudentsAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع أثناء البحث." };
  }
}

export async function revokeStudentDeviceAction(
  deviceId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(deviceId);
    if (!parsed.success) {
      return { ok: false, error: "معرّف الجهاز غير صالح." };
    }

    const { data, error } = await supabase.rpc("teacher_revoke_device", {
      p_device_id: parsed.data,
    });

    if (error) return { ok: false, error: error.message };
    const res = data as { ok?: boolean; error?: string } | null;
    if (res && res.ok === false) {
      return { ok: false, error: res.error ?? "تعذر إزالة الجهاز." };
    }

    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("revokeStudentDeviceAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function resetStudentDevicesAction(
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(userId);
    if (!parsed.success) {
      return { ok: false, error: "معرّف الطالب غير صالح." };
    }

    const { data, error } = await supabase.rpc("teacher_reset_user_devices", {
      p_user_id: parsed.data,
    });

    if (error) return { ok: false, error: error.message };
    const res = data as { ok?: boolean; error?: string } | null;
    if (res && res.ok === false) {
      return { ok: false, error: res.error ?? "تعذر تصفير الأجهزة." };
    }

    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("resetStudentDevicesAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function updateStudentSecurityAction(input: {
  user_id: string;
  max_devices: number;
  is_banned: boolean;
  ban_reason?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = studentSecurityUpdateSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "البيانات غير صالحة.",
      };
    }

    const { data, error } = await supabase.rpc(
      "teacher_update_student_security",
      {
        p_user_id: parsed.data.user_id,
        p_max_devices: parsed.data.max_devices,
        p_is_banned: parsed.data.is_banned,
        p_ban_reason: parsed.data.ban_reason || null,
      }
    );

    if (error) return { ok: false, error: error.message };
    const res = data as { ok?: boolean; error?: string } | null;
    if (!res?.ok) {
      return { ok: false, error: res?.error ?? "تعذر تحديث أمان الطالب." };
    }

    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("updateStudentSecurityAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function grantLessonExtensionAction(input: {
  user_id: string;
  lesson_id: string;
  extra_views: number;
  extend_days: number;
}): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = lessonExtensionSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "البيانات غير صالحة.",
      };
    }

    const { data, error } = await supabase.rpc(
      "teacher_grant_lesson_extension",
      {
        p_user_id: parsed.data.user_id,
        p_lesson_id: parsed.data.lesson_id,
        p_extra_views: parsed.data.extra_views,
        p_extend_days: parsed.data.extend_days,
      }
    );

    if (error) return { ok: false, error: error.message };
    const res = data as {
      ok?: boolean;
      error?: string;
      extra_views_granted?: number;
    } | null;
    if (!res?.ok) {
      return { ok: false, error: res?.error ?? "تعذر منح التمديد." };
    }

    revalidatePath("/");
    return {
      ok: true,
      message: `تم منح التمديد بنجاح ✓ (إجمالي المشاهدات الإضافية: ${res.extra_views_granted ?? parsed.data.extra_views})`,
    };
  } catch (err) {
    console.error("grantLessonExtensionAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function toggleLessonOverrideAction(input: {
  user_id: string;
  lesson_id: string;
  unlock: boolean;
  reason?: string | null;
}): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = lessonOverrideSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "البيانات غير صالحة.",
      };
    }

    const { data, error } = await supabase.rpc(
      "teacher_toggle_lesson_override",
      {
        p_user_id: parsed.data.user_id,
        p_lesson_id: parsed.data.lesson_id,
        p_unlock: parsed.data.unlock,
        p_reason: parsed.data.reason || null,
      }
    );

    if (error) return { ok: false, error: error.message };
    const res = data as { ok?: boolean; error?: string } | null;
    if (!res?.ok) {
      return { ok: false, error: res?.error ?? "تعذر تنفيذ الفتح الاستثنائي." };
    }

    revalidatePath("/");
    return {
      ok: true,
      message: parsed.data.unlock
        ? "تم الفتح الاستثنائي للمحاضرة بنجاح ✓"
        : "تم إلغاء الفتح الاستثنائي بنجاح ✓",
    };
  } catch (err) {
    console.error("toggleLessonOverrideAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export type StudentWhatsappReport = {
  student_id: string;
  full_name: string;
  student_code: string | null;
  parent_phone: string | null;
  completed_lessons: number;
  latest_quiz: {
    title: string;
    score: number;
    max_score: number;
    percentage: number;
    passed: boolean;
  } | null;
  homework: {
    total: number;
    approved: number;
    submitted: number;
    needs_revision: number;
  };
  parent_portal_url: string;
};

function buildParentPortalUrl(studentCode: string | null): string {
  const base = (
    process.env.NEXT_PUBLIC_STUDENT_APP_URL || "https://lingua-edu.vercel.app"
  ).replace(/\/+$/, "");
  return studentCode
    ? `${base}/parent?code=${encodeURIComponent(studentCode)}`
    : `${base}/parent`;
}

export async function getStudentWhatsappReportAction(userId: string): Promise<{
  ok: boolean;
  report?: StudentWhatsappReport;
  error?: string;
}> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(userId);
    if (!parsed.success) {
      return { ok: false, error: "معرّف الطالب غير صالح." };
    }

    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      "teacher_get_student_report",
      { p_user_id: parsed.data }
    );

    if (!rpcErr && rpcData) {
      const r = rpcData as Record<string, unknown>;
      if (r.ok === false) {
        return {
          ok: false,
          error: (r.error as string) ?? "تعذر جلب تقرير الطالب.",
        };
      }
      const payload = (r.report as Record<string, unknown> | undefined) ?? r;
      const studentCode = (payload.student_code as string | null) ?? null;
      const rawQuiz = payload.latest_quiz as Record<string, unknown> | null;
      const rawHw = payload.homework as Record<string, unknown> | null;

      return {
        ok: true,
        report: {
          student_id: parsed.data,
          full_name:
            (payload.full_name as string | null)?.trim() || "طالب Lingua",
          student_code: studentCode,
          parent_phone: (payload.parent_phone as string | null) ?? null,
          completed_lessons: Number(
            payload.completed_lessons ??
              payload.completed_lessons_count ??
              0
          ),
          latest_quiz: rawQuiz
            ? {
                title: String(rawQuiz.title ?? "امتحان"),
                score: Number(rawQuiz.score ?? 0),
                max_score: Number(
                  rawQuiz.max_score ?? rawQuiz.total_questions ?? 0
                ),
                percentage: Number(rawQuiz.percentage ?? 0),
                passed: Boolean(rawQuiz.passed),
              }
            : payload.last_quiz_percentage !== undefined &&
              payload.last_quiz_percentage !== null
            ? {
                title: String(payload.last_quiz_title ?? "آخر امتحان"),
                score: Number(payload.last_quiz_score ?? 0),
                max_score: Number(payload.last_quiz_max_score ?? 100),
                percentage: Number(payload.last_quiz_percentage ?? 0),
                passed: Boolean(payload.last_quiz_passed ?? true),
              }
            : null,
          homework: {
            total: Number(rawHw?.total ?? payload.homework_total ?? 0),
            approved: Number(rawHw?.approved ?? payload.homework_approved ?? 0),
            submitted: Number(
              rawHw?.submitted ?? payload.homework_submitted ?? 0
            ),
            needs_revision: Number(
              rawHw?.needs_revision ?? payload.homework_needs_revision ?? 0
            ),
          },
          parent_portal_url:
            (payload.parent_portal_url as string | null) ||
            buildParentPortalUrl(studentCode),
        },
      };
    }

    // Safe fallback if teacher_get_student_report RPC is not yet deployed on DB
    const [
      { data: profile },
      { count: completedCount },
      { data: latestAttempt },
      { data: hwRows },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, student_code, parent_phone")
        .eq("id", parsed.data)
        .maybeSingle(),
      supabase
        .from("lesson_progress")
        .select("lesson_id", { count: "exact", head: true })
        .eq("user_id", parsed.data),
      supabase
        .from("quiz_attempts")
        .select("quiz_id, score, max_score, total_questions, percentage, passed")
        .eq("user_id", parsed.data)
        .order("submitted_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("homework_submissions")
        .select("status")
        .eq("user_id", parsed.data),
    ]);

    if (!profile) {
      return { ok: false, error: "لم يتم العثور على بيانات الطالب." };
    }

    let quizTitle = "آخر امتحان";
    if (latestAttempt?.quiz_id) {
      const { data: quizRow } = await supabase
        .from("lesson_quizzes")
        .select("title")
        .eq("id", latestAttempt.quiz_id)
        .maybeSingle();
      if (quizRow?.title) quizTitle = quizRow.title as string;
    }

    const hwList = hwRows ?? [];
    const studentCode = (profile.student_code as string | null) ?? null;

    return {
      ok: true,
      report: {
        student_id: parsed.data,
        full_name: (profile.full_name as string | null)?.trim() || "طالب Lingua",
        student_code: studentCode,
        parent_phone: (profile.parent_phone as string | null) ?? null,
        completed_lessons: completedCount ?? 0,
        latest_quiz: latestAttempt
          ? {
              title: quizTitle,
              score: Number(latestAttempt.score ?? 0),
              max_score: Number(
                latestAttempt.max_score || latestAttempt.total_questions || 0
              ),
              percentage: Number(latestAttempt.percentage ?? 0),
              passed: Boolean(latestAttempt.passed),
            }
          : null,
        homework: {
          total: hwList.length,
          approved: hwList.filter((h) => h.status === "approved").length,
          submitted: hwList.filter((h) => h.status === "submitted").length,
          needs_revision: hwList.filter((h) => h.status === "needs_revision")
            .length,
        },
        parent_portal_url: buildParentPortalUrl(studentCode),
      },
    };
  } catch (err) {
    console.error("getStudentWhatsappReportAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع أثناء تجهيز التقرير." };
  }
}
