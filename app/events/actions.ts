"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTeacher } from "@/lib/auth/dal";
import { cairoLocalInputToUtcIso } from "@/lib/datetime";
import { sanitizeHttpUrl } from "@/lib/security";
import { uuidSchema } from "@/lib/validation";

export const EVENT_TYPES = [
  "live_revision",
  "weekly_challenge",
  "contest",
  "announcement",
  "workshop",
] as const;

export type PlatformEventType = (typeof EVENT_TYPES)[number];

const upsertEventSchema = z.object({
  id: uuidSchema.optional(),
  title: z.string().trim().min(2, "عنوان الفعالية مطلوب").max(180),
  description: z.string().trim().min(2, "وصف الفعالية مطلوب").max(3000),
  event_type: z.enum(EVENT_TYPES),
  course_id: z.union([z.null(), uuidSchema]).optional(),
  cover_url: z.string().trim().max(1500).optional().nullable(),
  starts_at_local: z.string().trim().optional().nullable(),
  ends_at_local: z.string().trim().optional().nullable(),
  action_url: z.string().trim().max(1500).optional().nullable(),
  action_label: z.string().trim().max(80).optional().nullable(),
  is_pinned: z.boolean().default(false),
  is_active: z.boolean().default(true),
});

const toggleEventFlagSchema = z.object({
  id: uuidSchema,
  field: z.enum(["is_pinned", "is_active"]),
  value: z.boolean(),
});

export async function upsertPlatformEventAction(input: {
  id?: string;
  title: string;
  description: string;
  event_type: PlatformEventType;
  course_id?: string | null;
  cover_url?: string | null;
  starts_at_local?: string | null;
  ends_at_local?: string | null;
  action_url?: string | null;
  action_label?: string | null;
  is_pinned?: boolean;
  is_active?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = upsertEventSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "بيانات الفعالية غير صالحة.",
      };
    }

    const d = parsed.data;
    const coverUrl = d.cover_url ? sanitizeHttpUrl(d.cover_url) : null;
    if (d.cover_url && !coverUrl) {
      return { ok: false, error: "رابط صورة الغلاف غير صالح." };
    }
    const actionUrl = d.action_url ? sanitizeHttpUrl(d.action_url) : null;
    if (d.action_url && !actionUrl) {
      return { ok: false, error: "رابط الإجراء غير صالح." };
    }

    const startsAt = d.starts_at_local
      ? cairoLocalInputToUtcIso(d.starts_at_local)
      : null;
    const endsAt = d.ends_at_local
      ? cairoLocalInputToUtcIso(d.ends_at_local)
      : null;

    if (d.starts_at_local && !startsAt) {
      return { ok: false, error: "تاريخ بداية الفعالية غير صالح." };
    }
    if (d.ends_at_local && !endsAt) {
      return { ok: false, error: "تاريخ نهاية الفعالية غير صالح." };
    }

    const payload = {
      title: d.title,
      description: d.description,
      event_type: d.event_type,
      course_id: d.course_id ?? null,
      cover_url: coverUrl,
      starts_at: startsAt,
      ends_at: endsAt,
      action_url: actionUrl,
      action_label: d.action_label || null,
      is_pinned: d.is_pinned,
      is_active: d.is_active,
    };

    if (d.id) {
      const query = supabase
        .from("platform_events")
        .update(payload)
        .eq("id", d.id);
      if (!isAdmin) query.eq("teacher_id", userId);
      const { error } = await query;
      if (error) return { ok: false, error: error.message };
    } else {
      const { count } = await supabase
        .from("platform_events")
        .select("id", { count: "exact", head: true });
      const { error } = await supabase.from("platform_events").insert({
        ...payload,
        teacher_id: userId,
        sort_order: count ?? 0,
      });
      if (error) return { ok: false, error: error.message };
    }

    revalidatePath("/events");
    return { ok: true };
  } catch (err) {
    console.error("upsertPlatformEventAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function toggleEventFlagAction(input: {
  id: string;
  field: "is_pinned" | "is_active";
  value: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = toggleEventFlagSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "بيانات غير صالحة." };

    const query = supabase
      .from("platform_events")
      .update({ [parsed.data.field]: parsed.data.value })
      .eq("id", parsed.data.id);
    if (!isAdmin) query.eq("teacher_id", userId);

    const { error } = await query;
    if (error) return { ok: false, error: error.message };
    revalidatePath("/events");
    return { ok: true };
  } catch (err) {
    console.error("toggleEventFlagAction error:", err);
    return { ok: false, error: "تعذر تحديث الحالة." };
  }
}

export async function moveEventAction(
  eventId: string,
  dir: "up" | "down"
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = uuidSchema.safeParse(eventId);
    if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

    const baseQuery = supabase
      .from("platform_events")
      .select("id")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    if (!isAdmin) baseQuery.eq("teacher_id", userId);

    const { data: rows } = await baseQuery;
    if (!rows) return { ok: false, error: "تعذر الترتيب." };

    const ids = rows.map((r) => r.id as string);
    const i = ids.indexOf(parsed.data);
    const j = dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return { ok: true };

    [ids[i], ids[j]] = [ids[j], ids[i]];
    await Promise.all(
      ids.map((id, idx) =>
        supabase
          .from("platform_events")
          .update({ sort_order: idx })
          .eq("id", id)
      )
    );

    revalidatePath("/events");
    return { ok: true };
  } catch (err) {
    console.error("moveEventAction error:", err);
    return { ok: false, error: "تعذر حفظ الترتيب." };
  }
}

export async function deletePlatformEventAction(
  eventId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase, userId, isAdmin } = await requireTeacher();
    const parsed = uuidSchema.safeParse(eventId);
    if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

    const query = supabase
      .from("platform_events")
      .delete()
      .eq("id", parsed.data);
    if (!isAdmin) query.eq("teacher_id", userId);

    const { error } = await query;
    if (error) return { ok: false, error: error.message };
    revalidatePath("/events");
    return { ok: true };
  } catch (err) {
    console.error("deletePlatformEventAction error:", err);
    return { ok: false, error: "تعذر حذف الفعالية." };
  }
}
