"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid, sanitizeHttpUrl } from "@/lib/security";

async function requireTeacher() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("غير مسجّل");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "teacher" && profile?.role !== "admin") {
    throw new Error("غير مصرّح");
  }
  return {
    supabase,
    userId: user.id,
    isAdmin: profile.role === "admin",
    fullName: (profile.full_name as string | null)?.trim() || null,
  };
}

async function requireAdmin() {
  const staff = await requireTeacher();
  if (!staff.isAdmin) throw new Error("هذه العملية للأدمن فقط");
  return staff;
}

function text(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

function parsePrice(form: FormData, key: string): number {
  const raw = Number(text(form, key));
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.round(raw * 100) / 100;
}

export async function addGrade(form: FormData) {
  try {
    const { supabase } = await requireAdmin();
    const title = text(form, "title");
    if (!title) return;
    const { error } = await supabase.from("grades").insert({ title });
    if (error) console.error("addGrade error:", error.message);
    revalidatePath("/");
  } catch (err) {
    console.error("addGrade error:", err);
  }
}

export async function addCourse(form: FormData) {
  try {
    const { supabase, userId, fullName } = await requireTeacher();
    const title = text(form, "title");
    const grade_id = text(form, "grade_id");
    if (!title || !grade_id || !isValidUuid(grade_id)) return;

    const subject = text(form, "subject") || "عام";
    const teacher_name = text(form, "teacher_name") || fullName;
    const price = parsePrice(form, "price");
    const cover_url = sanitizeHttpUrl(text(form, "cover_url"));

    const { error } = await supabase.from("courses").insert({
      title,
      grade_id,
      description: text(form, "description") || null,
      subject,
      teacher_name,
      price,
      cover_url,
      instructor_id: userId,
    });

    if (error) {
      console.error("addCourse insert error:", error.message);
      return;
    }

    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/dashboard");
  } catch (err) {
    console.error("addCourse error:", err);
  }
}

export async function addLesson(form: FormData) {
  try {
    const { supabase } = await requireTeacher();
    const title = text(form, "title");
    const course_id = text(form, "course_id");
    if (!title || !course_id || !isValidUuid(course_id)) return;

    const video_url = sanitizeHttpUrl(text(form, "video_url"));
    const homework_url = sanitizeHttpUrl(text(form, "homework_url"));
    const homework_title =
      text(form, "homework_title") || (homework_url ? "واجب المحاضرة" : null);
    const unit_title = text(form, "unit_title") || null;

    const { error } = await supabase.from("lessons").insert({
      title,
      course_id,
      unit_title,
      description: text(form, "description") || null,
      is_free: form.get("is_free") === "on",
      video_url,
      homework_url,
      homework_title,
    });

    if (error) {
      console.error("addLesson insert error:", error.message);
      return;
    }

    revalidatePath("/");
    revalidatePath(`/courses/${course_id}`);
    revalidatePath("/courses");
    revalidatePath("/dashboard");
  } catch (err) {
    console.error("addLesson error:", err);
  }
}

export async function togglePublish(form: FormData) {
  try {
    const { supabase } = await requireTeacher();
    const table = text(form, "table");
    const id = text(form, "id");
    const current = text(form, "current") === "true";
    if (!id || !isValidUuid(id) || (table !== "courses" && table !== "lessons")) return;
    await supabase.from(table).update({ is_published: !current }).eq("id", id);
    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/dashboard");
  } catch (err) {
    console.error("togglePublish error:", err);
  }
}

export async function toggleFree(form: FormData) {
  try {
    const { supabase } = await requireTeacher();
    const id = text(form, "id");
    const current = text(form, "current") === "true";
    if (!id || !isValidUuid(id)) return;
    await supabase.from("lessons").update({ is_free: !current }).eq("id", id);
    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/dashboard");
  } catch (err) {
    console.error("toggleFree error:", err);
  }
}

export async function deleteItem(form: FormData) {
  try {
    const { supabase } = await requireTeacher();
    const table = text(form, "table");
    const id = text(form, "id");
    if (!id || !isValidUuid(id) || !["grades", "courses", "lessons"].includes(table)) return;
    await supabase.from(table).delete().eq("id", id);
    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/dashboard");
  } catch (err) {
    console.error("deleteItem error:", err);
  }
}

export async function editItem(
  form: FormData
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const table = text(form, "table");
    const id = text(form, "id");
    const title = text(form, "title");
    if (!id || !isValidUuid(id) || !title || !["courses", "lessons"].includes(table)) {
      return { ok: false, error: "البيانات المدخلة غير صالحة." };
    }

    if (table === "courses") {
      const subject = text(form, "subject") || "عام";
      const teacher_name = text(form, "teacher_name") || null;
      const price = parsePrice(form, "price");
      const rawCover = text(form, "cover_url");
      const cover_url = rawCover ? sanitizeHttpUrl(rawCover) : null;
      if (rawCover && !cover_url) {
        return { ok: false, error: "رابط صورة الغلاف غير صالح." };
      }

      const { error } = await supabase
        .from("courses")
        .update({
          title,
          description: text(form, "description") || null,
          subject,
          teacher_name,
          price,
          cover_url,
        })
        .eq("id", id);

      if (error) {
        console.error("editItem courses error:", error.message);
        return { ok: false, error: `تعذر تحديث الكورس: ${error.message}` };
      }

      revalidatePath("/");
      revalidatePath(`/courses/${id}`);
      revalidatePath("/courses");
      revalidatePath("/dashboard");
      return { ok: true };
    }

    const rawVideo = text(form, "video_url");
    const video_url = rawVideo ? sanitizeHttpUrl(rawVideo) : null;
    if (rawVideo && !video_url) {
      return { ok: false, error: "رابط الفيديو غير صالح." };
    }

    const rawHomework = text(form, "homework_url");
    const homework_url = rawHomework ? sanitizeHttpUrl(rawHomework) : null;
    if (rawHomework && !homework_url) {
      return { ok: false, error: "رابط الواجب غير صالح." };
    }

    const homework_title =
      text(form, "homework_title") || (homework_url ? "واجب المحاضرة" : null);
    const unit_title = text(form, "unit_title") || null;

    const { error } = await supabase
      .from("lessons")
      .update({
        title,
        unit_title,
        description: text(form, "description") || null,
        video_url,
        homework_url,
        homework_title,
      })
      .eq("id", id);

    if (error) {
      console.error("editItem lessons error:", error.message);
      return { ok: false, error: `تعذر تحديث المحاضرة: ${error.message}` };
    }

    revalidatePath("/");
    revalidatePath(`/lessons/${id}`);
    revalidatePath("/courses");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    console.error("editItem error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع أثناء الحفظ." };
  }
}

export async function moveItem(form: FormData) {
  try {
    const { supabase } = await requireTeacher();
    const table = text(form, "table");
    const id = text(form, "id");
    const dir = text(form, "dir");
    if (!id || !["courses", "lessons"].includes(table)) return;
    if (dir !== "up" && dir !== "down") return;

    const parentCol = table === "courses" ? "grade_id" : "course_id";

    const { data: item } = await supabase
      .from(table)
      .select(`id, ${parentCol}`)
      .eq("id", id)
      .single();
    if (!item) return;

    const parentId = (item as unknown as Record<string, string>)[parentCol];

    const { data: siblings } = await supabase
      .from(table)
      .select("id")
      .eq(parentCol, parentId)
      .order("sort_order")
      .order("created_at");
    if (!siblings) return;

    const ids = siblings.map((s) => s.id as string);
    const i = ids.indexOf(id);
    const j = dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return;

    [ids[i], ids[j]] = [ids[j], ids[i]];

    await Promise.all(
      ids.map((sid, idx) =>
        supabase.from(table).update({ sort_order: idx }).eq("id", sid)
      )
    );
    revalidatePath("/");
  } catch (err) {
    console.error("moveItem error:", err);
  }
}

async function creditWalletByUserId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  amount: number,
  note: string
) {
  const { data, error } = await supabase.rpc("credit_user_wallet", {
    p_user_id: userId,
    p_amount: amount,
    p_note: note,
  });

  if (error) {
    console.error("credit_user_wallet rpc error:", error.message);
    return false;
  }

  const res = data as { ok?: boolean; error?: string } | null;
  if (!res?.ok) {
    console.error("credit_user_wallet failed:", res?.error);
    return false;
  }

  return true;
}

export type TeacherActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export async function topUpWalletByEmailWithState(
  _prev: TeacherActionState,
  form: FormData
): Promise<TeacherActionState> {
  try {
    const { supabase } = await requireAdmin();
    const email = text(form, "email").toLowerCase();
    const amount = Number(text(form, "amount"));
    if (!email || !Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
      return {
        status: "error",
        message: "أدخل إيميل صحيح ومبلغ بين 1 و 1,000,000 جنيه.",
      };
    }

    const { data: userId, error: findErr } = await supabase.rpc(
      "find_user_id_by_email",
      { p_email: email }
    );
    if (findErr || !userId) {
      console.error("topUpWalletByEmail find user error:", findErr?.message);
      return {
        status: "error",
        message: "لم يتم العثور على طالب بهذا البريد الإلكتروني.",
      };
    }

    const rounded = Math.round(amount * 100) / 100;
    const ok = await creditWalletByUserId(
      supabase,
      userId as string,
      rounded,
      "شحن رصيد يدوي بواسطة الإدارة/المدرس"
    );

    if (!ok) {
      return {
        status: "error",
        message: "تعذر إضافة الرصيد حالياً، جرّب مرة تانية.",
      };
    }

    revalidatePath("/");
    revalidatePath("/dashboard");
    revalidatePath("/subscription");

    return {
      status: "success",
      message: `تم إضافة ${rounded} ج.م إلى محفظة ${email} بنجاح ✓`,
    };
  } catch (err) {
    console.error("topUpWalletByEmailWithState error:", err);
    return {
      status: "error",
      message: "حدث خطأ غير متوقع أثناء إضافة الرصيد.",
    };
  }
}

export async function topUpWalletByEmail(form: FormData) {
  try {
    const { supabase } = await requireAdmin();
    const email = text(form, "email").toLowerCase();
    const amount = Number(text(form, "amount"));
    if (!email || !Number.isFinite(amount) || amount <= 0 || amount > 1000000) return;

    const { data: userId, error: findErr } = await supabase.rpc(
      "find_user_id_by_email",
      { p_email: email }
    );
    if (findErr || !userId) {
      console.error("topUpWalletByEmail find user error:", findErr?.message);
      return;
    }

    const ok = await creditWalletByUserId(
      supabase,
      userId as string,
      Math.round(amount * 100) / 100,
      "شحن رصيد يدوي بواسطة الإدارة/المدرس"
    );

    if (ok) {
      revalidatePath("/");
      revalidatePath("/dashboard");
      revalidatePath("/subscription");
    }
  } catch (err) {
    console.error("topUpWalletByEmail error:", err);
  }
}

export async function approvePayment(form: FormData) {
  try {
    const { supabase } = await requireAdmin();
    const id = text(form, "id");
    if (!id || !isValidUuid(id)) return;

    // Prefer the atomic DB RPC (locks row FOR UPDATE to prevent double-crediting)
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      "approve_payment_request",
      { p_request_id: id }
    );

    if (!rpcErr) {
      const res = rpcData as { ok?: boolean; error?: string } | null;
      if (!res?.ok) {
        console.error("approve_payment_request failed:", res?.error);
        return;
      }
      revalidatePath("/");
      revalidatePath("/dashboard");
      revalidatePath("/subscription");
      return;
    }

    // Safe fallback if migration has not yet been applied:
    // atomically claim the pending request FIRST before crediting the wallet.
    const { data: claimed, error: claimErr } = await supabase
      .from("payment_requests")
      .update({ status: "approved" })
      .eq("id", id)
      .eq("status", "pending")
      .select("user_id, plan, days, amount")
      .maybeSingle();

    if (claimErr || !claimed) {
      console.error("approvePayment claim error:", claimErr?.message);
      return;
    }

    const rawAmount =
      claimed.amount !== null &&
      claimed.amount !== undefined &&
      Number(claimed.amount) > 0
        ? Number(claimed.amount)
        : Number(claimed.days) || 0;

    if (rawAmount > 0) {
      const credited = await creditWalletByUserId(
        supabase,
        claimed.user_id as string,
        Math.round(rawAmount * 100) / 100,
        `شحن محفظة عبر طلب دفع (${String(claimed.plan ?? "طلب")})`
      );
      if (!credited) {
        // Roll back status if crediting failed
        await supabase
          .from("payment_requests")
          .update({ status: "pending" })
          .eq("id", id);
        return;
      }
    }

    revalidatePath("/");
    revalidatePath("/dashboard");
    revalidatePath("/subscription");
  } catch (err) {
    console.error("approvePayment error:", err);
  }
}

export async function rejectPayment(form: FormData) {
  try {
    const { supabase } = await requireAdmin();
    const id = text(form, "id");
    if (!id || !isValidUuid(id)) return;
    await supabase
      .from("payment_requests")
      .update({ status: "rejected" })
      .eq("id", id)
      .eq("status", "pending");
    revalidatePath("/");
    revalidatePath("/subscription");
  } catch (err) {
    console.error("rejectPayment error:", err);
  }
}

export async function togglePrerequisite(form: FormData) {
  try {
    const { supabase } = await requireTeacher();
    const id = text(form, "id");
    const current = text(form, "current") === "true";
    if (!id || !isValidUuid(id)) return;
    await supabase
      .from("lessons")
      .update({ require_previous_completion: !current })
      .eq("id", id);
    revalidatePath("/");
    revalidatePath("/courses");
  } catch (err) {
    console.error("togglePrerequisite error:", err);
  }
}

export async function manageTeacherAction(
  _prev: TeacherActionState,
  form: FormData
): Promise<TeacherActionState> {
  try {
    const { supabase } = await requireAdmin();
    const email = text(form, "email").toLowerCase();
    const role = text(form, "role") || "teacher";
    const specialty = text(form, "specialty");
    const bio = text(form, "bio");
    const commissionRate = Number(text(form, "commission_rate"));

    if (!email) {
      return { status: "error", message: "أدخل البريد الإلكتروني لحساب المدرس." };
    }
    if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 100) {
      return { status: "error", message: "نسبة العمولة يجب أن تكون بين 0% و 100%." };
    }

    const { data, error } = await supabase.rpc("set_teacher_account", {
      p_email: email,
      p_role: role,
      p_specialty: specialty || null,
      p_commission_rate: commissionRate,
      p_bio: bio || null,
    });

    if (error) {
      return { status: "error", message: `تعذر التحديث: ${error.message}` };
    }

    const res = data as { ok?: boolean; error?: string } | null;
    if (!res?.ok) {
      return { status: "error", message: res?.error ?? "تعذر تحديث حساب المدرس." };
    }

    revalidatePath("/");
    return {
      status: "success",
      message: `تم تحديث حساب ${email} (${role}) بعمولة منصة ${commissionRate}% بنجاح ✓`,
    };
  } catch (err) {
    console.error("manageTeacherAction error:", err);
    return { status: "error", message: "حدث خطأ غير متوقع." };
  }
}

export async function updateMyTeacherProfileAction(
  _prev: TeacherActionState,
  form: FormData
): Promise<TeacherActionState> {
  try {
    const { supabase, userId } = await requireTeacher();
    const fullName = text(form, "full_name").slice(0, 80);
    const specialty = text(form, "specialty").slice(0, 80);
    const bio = text(form, "bio").slice(0, 500);
    const avatarUrl = sanitizeHttpUrl(text(form, "avatar_url"));

    if (!fullName) {
      return { status: "error", message: "أدخل الاسم." };
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        specialty: specialty || null,
        bio: bio || null,
        avatar_url: avatarUrl,
      })
      .eq("id", userId);

    if (error) {
      return { status: "error", message: `تعذر حفظ الملف الشخصي: ${error.message}` };
    }

    revalidatePath("/");
    return { status: "success", message: "تم تحديث ملفك التعريفي بنجاح ✓" };
  } catch (err) {
    console.error("updateMyTeacherProfileAction error:", err);
    return { status: "error", message: "حدث خطأ غير متوقع." };
  }
}

export async function requestPayoutAction(
  _prev: TeacherActionState,
  form: FormData
): Promise<TeacherActionState> {
  try {
    const { supabase } = await requireTeacher();
    const amount = Number(text(form, "amount"));
    const method = text(form, "method") || "vodafone_cash";
    const destination = text(form, "destination");

    if (!Number.isFinite(amount) || amount < 50) {
      return { status: "error", message: "الحد الأدنى لطلب السحب هو 50 ج.م." };
    }
    if (!destination) {
      return { status: "error", message: "أدخل رقم المحفظة أو الحساب." };
    }

    const { data, error } = await supabase.rpc("request_teacher_payout", {
      p_amount: amount,
      p_method: method,
      p_destination: destination,
    });

    if (error) {
      return { status: "error", message: `تعذر إرسال الطلب: ${error.message}` };
    }

    const res = data as { ok?: boolean; error?: string; requested?: number } | null;
    if (!res?.ok) {
      return { status: "error", message: res?.error ?? "تعذر إرسال طلب السحب." };
    }

    revalidatePath("/");
    return {
      status: "success",
      message: `تم إرسال طلب سحب بقيمة ${res.requested ?? amount} ج.م بنجاح ✓`,
    };
  } catch (err) {
    console.error("requestPayoutAction error:", err);
    return { status: "error", message: "حدث خطأ غير متوقع." };
  }
}

export async function processPayoutAction(form: FormData) {
  try {
    const { supabase } = await requireAdmin();
    const id = text(form, "id");
    const status = text(form, "status");
    const note = text(form, "admin_note");
    if (!id || !isValidUuid(id)) return;
    if (status !== "paid" && status !== "rejected") return;

    await supabase.rpc("process_teacher_payout", {
      p_payout_id: id,
      p_status: status,
      p_admin_note: note || null,
    });

    revalidatePath("/");
  } catch (err) {
    console.error("processPayoutAction error:", err);
  }
}