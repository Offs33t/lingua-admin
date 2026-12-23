"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTeacher } from "@/lib/auth/dal";
import { cairoLocalInputToUtcIso } from "@/lib/datetime";
import { sanitizeHttpUrl } from "@/lib/security";
import { uuidSchema } from "@/lib/validation";

export const LESSON_ITEM_TYPES = [
  "video_explanation",
  "video_homework_solution",
  "video_review",
  "homework",
  "attachment",
  "quiz",
  "note",
] as const;

export type LessonItemType = (typeof LESSON_ITEM_TYPES)[number];

export type LessonItemRecord = {
  id: string;
  lesson_id: string;
  item_type: LessonItemType;
  title: string;
  description: string | null;
  sort_order: number;
  is_visible: boolean;
  is_free_preview: boolean;
  is_required: boolean;
  video_url: string | null;
  bunny_video_id: string | null;
  duration_minutes: number | null;
  file_url: string | null;
  quiz_id: string | null;
  max_score: number | null;
  due_at: string | null;
  content_markdown: string | null;
  created_at: string;
};

const lessonItemUpsertSchema = z.object({
  id: uuidSchema.optional(),
  lesson_id: uuidSchema,
  item_type: z.enum(LESSON_ITEM_TYPES),
  title: z.string().trim().min(1, "عنوان العنصر مطلوب").max(200),
  description: z.string().trim().max(1000).optional().nullable(),
  is_visible: z.boolean().default(true),
  is_free_preview: z.boolean().default(false),
  is_required: z.boolean().default(false),
  video_url: z.string().trim().max(1500).optional().nullable(),
  bunny_video_id: z.string().trim().max(120).optional().nullable(),
  duration_minutes: z
    .union([z.null(), z.coerce.number().int().min(0).max(1440)])
    .optional(),
  file_url: z.string().trim().max(1500).optional().nullable(),
  quiz_id: z.union([z.null(), uuidSchema]).optional(),
  max_score: z
    .union([z.null(), z.coerce.number().int().min(0).max(1000)])
    .optional(),
  due_at_local: z.string().trim().optional().nullable(),
  content_markdown: z.string().trim().max(10000).optional().nullable(),
});

const reorderSchema = z.object({
  lesson_id: uuidSchema,
  ordered_ids: z.array(uuidSchema).min(1).max(200),
});

const toggleFlagSchema = z.object({
  id: uuidSchema,
  field: z.enum(["is_visible", "is_free_preview", "is_required"]),
  value: z.boolean(),
});

export async function listLessonItemsAction(lessonId: string): Promise<{
  ok: boolean;
  items?: LessonItemRecord[];
  error?: string;
}> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(lessonId);
    if (!parsed.success) return { ok: false, error: "معرّف الحصة غير صالح." };

    const { data, error } = await supabase
      .from("lesson_items")
      .select("*")
      .eq("lesson_id", parsed.data)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) return { ok: false, error: error.message };
    return { ok: true, items: (data ?? []) as LessonItemRecord[] };
  } catch (err) {
    console.error("listLessonItemsAction error:", err);
    return { ok: false, error: "تعذر تحميل عناصر الحصة." };
  }
}

export async function upsertLessonItemAction(input: {
  id?: string;
  lesson_id: string;
  item_type: LessonItemType;
  title: string;
  description?: string | null;
  is_visible?: boolean;
  is_free_preview?: boolean;
  is_required?: boolean;
  video_url?: string | null;
  bunny_video_id?: string | null;
  duration_minutes?: number | null;
  file_url?: string | null;
  quiz_id?: string | null;
  max_score?: number | null;
  due_at_local?: string | null;
  content_markdown?: string | null;
}): Promise<{ ok: boolean; item?: LessonItemRecord; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = lessonItemUpsertSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "بيانات العنصر غير صالحة.",
      };
    }

    const d = parsed.data;
    const videoUrl = d.video_url ? sanitizeHttpUrl(d.video_url) : null;
    if (d.video_url && !videoUrl) {
      return { ok: false, error: "رابط الفيديو غير صالح." };
    }
    const fileUrl = d.file_url ? sanitizeHttpUrl(d.file_url) : null;
    if (d.file_url && !fileUrl) {
      return { ok: false, error: "رابط الملف غير صالح." };
    }

    const dueAt = d.due_at_local
      ? cairoLocalInputToUtcIso(d.due_at_local)
      : null;
    if (d.due_at_local && !dueAt) {
      return { ok: false, error: "موعد التسليم غير صالح." };
    }

    const payload = {
      lesson_id: d.lesson_id,
      item_type: d.item_type,
      title: d.title,
      description: d.description || null,
      is_visible: d.is_visible,
      is_free_preview: d.is_free_preview,
      is_required: d.is_required,
      video_url: videoUrl,
      bunny_video_id: d.bunny_video_id || null,
      duration_minutes: d.duration_minutes ?? null,
      file_url: fileUrl,
      quiz_id: d.quiz_id ?? null,
      max_score: d.item_type === "homework" ? (d.max_score ?? 10) : null,
      due_at: dueAt,
      content_markdown: d.content_markdown || null,
      updated_at: new Date().toISOString(),
    };

    if (d.id) {
      const { data, error } = await supabase
        .from("lesson_items")
        .update(payload)
        .eq("id", d.id)
        .select("*")
        .single();
      if (error) return { ok: false, error: error.message };
      revalidatePath("/");
      return { ok: true, item: data as LessonItemRecord };
    }

    const { count } = await supabase
      .from("lesson_items")
      .select("id", { count: "exact", head: true })
      .eq("lesson_id", d.lesson_id);

    const { data, error } = await supabase
      .from("lesson_items")
      .insert({ ...payload, sort_order: count ?? 0 })
      .select("*")
      .single();

    if (error) return { ok: false, error: error.message };
    revalidatePath("/");
    return { ok: true, item: data as LessonItemRecord };
  } catch (err) {
    console.error("upsertLessonItemAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع أثناء الحفظ." };
  }
}

export async function deleteLessonItemAction(
  itemId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(itemId);
    if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

    const { error } = await supabase
      .from("lesson_items")
      .delete()
      .eq("id", parsed.data);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("deleteLessonItemAction error:", err);
    return { ok: false, error: "تعذر حذف العنصر." };
  }
}

export async function duplicateLessonItemAction(
  itemId: string
): Promise<{ ok: boolean; item?: LessonItemRecord; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(itemId);
    if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

    const { data: orig, error: fetchErr } = await supabase
      .from("lesson_items")
      .select("*")
      .eq("id", parsed.data)
      .single();

    if (fetchErr || !orig) return { ok: false, error: "العنصر غير موجود." };

    const { data, error } = await supabase
      .from("lesson_items")
      .insert({
        lesson_id: orig.lesson_id,
        item_type: orig.item_type,
        title: `${orig.title} (نسخة)`,
        description: orig.description,
        sort_order: Number(orig.sort_order ?? 0) + 1,
        is_visible: orig.is_visible,
        is_free_preview: orig.is_free_preview,
        is_required: orig.is_required,
        video_url: orig.video_url,
        bunny_video_id: orig.bunny_video_id,
        duration_minutes: orig.duration_minutes,
        file_url: orig.file_url,
        quiz_id: orig.quiz_id,
        max_score: orig.max_score,
        due_at: orig.due_at,
        content_markdown: orig.content_markdown,
      })
      .select("*")
      .single();

    if (error) return { ok: false, error: error.message };
    revalidatePath("/");
    return { ok: true, item: data as LessonItemRecord };
  } catch (err) {
    console.error("duplicateLessonItemAction error:", err);
    return { ok: false, error: "تعذر تكرار العنصر." };
  }
}

export async function toggleLessonItemFlagAction(input: {
  id: string;
  field: "is_visible" | "is_free_preview" | "is_required";
  value: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = toggleFlagSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "بيانات غير صالحة." };

    const { error } = await supabase
      .from("lesson_items")
      .update({
        [parsed.data.field]: parsed.data.value,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.id);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("toggleLessonItemFlagAction error:", err);
    return { ok: false, error: "تعذر تحديث الحالة." };
  }
}

export async function reorderLessonItemsAction(input: {
  lesson_id: string;
  ordered_ids: string[];
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = reorderSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "بيانات الترتيب غير صالحة." };

    await Promise.all(
      parsed.data.ordered_ids.map((id, index) =>
        supabase
          .from("lesson_items")
          .update({ sort_order: index, updated_at: new Date().toISOString() })
          .eq("id", id)
          .eq("lesson_id", parsed.data.lesson_id)
      )
    );

    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("reorderLessonItemsAction error:", err);
    return { ok: false, error: "تعذر حفظ الترتيب." };
  }
}

export async function applyStandardLessonTemplateAction(
  lessonId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(lessonId);
    if (!parsed.success) return { ok: false, error: "معرّف الحصة غير صالح." };

    const { count } = await supabase
      .from("lesson_items")
      .select("id", { count: "exact", head: true })
      .eq("lesson_id", parsed.data);

    const base = count ?? 0;
    const templateRows = [
      {
        lesson_id: parsed.data,
        item_type: "video_explanation",
        title: "فيديو الشرح الأساسي",
        sort_order: base,
        is_visible: true,
        is_required: true,
      },
      {
        lesson_id: parsed.data,
        item_type: "attachment",
        title: "مذكرة وملخص الحصة (PDF)",
        sort_order: base + 1,
        is_visible: true,
        is_required: false,
      },
      {
        lesson_id: parsed.data,
        item_type: "homework",
        title: "الواجب المنزلي (1)",
        sort_order: base + 2,
        is_visible: true,
        is_required: true,
        max_score: 10,
      },
      {
        lesson_id: parsed.data,
        item_type: "video_homework_solution",
        title: "فيديو حل ومراجعة الواجب",
        sort_order: base + 3,
        is_visible: true,
        is_required: false,
      },
    ];

    const { error } = await supabase.from("lesson_items").insert(templateRows);
    if (error) return { ok: false, error: error.message };

    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("applyStandardLessonTemplateAction error:", err);
    return { ok: false, error: "تعذر تطبيق القالب القياسي." };
  }
}
