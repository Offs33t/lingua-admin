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
