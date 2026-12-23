"use server";

import { revalidatePath } from "next/cache";
import { requireTeacher } from "@/lib/auth/dal";
import { cairoLocalInputToUtcIso } from "@/lib/datetime";
import { sanitizeHttpUrl } from "@/lib/security";
import {
  essayGradeSchema,
  quizQuestionUpsertSchema,
  quizUpsertSchema,
  uuidSchema,
} from "@/lib/validation";

export async function upsertQuizAction(input: {
  id?: string;
  title: string;
  description?: string | null;
  quiz_type: string;
  course_id?: string | null;
  lesson_id?: string | null;
  time_limit_minutes: number;
  pass_score: number;
  max_attempts: number;
  randomize_questions: boolean;
  shuffle_options: boolean;
  show_answers_mode: string;
  is_published: boolean;
  starts_at_local?: string | null;
  ends_at_local?: string | null;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const { supabase } = await requireTeacher();

    const starts_at = input.starts_at_local
      ? cairoLocalInputToUtcIso(input.starts_at_local)
      : null;
    const ends_at = input.ends_at_local
      ? cairoLocalInputToUtcIso(input.ends_at_local)
      : null;

    if (input.starts_at_local && !starts_at) {
      return { ok: false, error: "تاريخ بداية الامتحان غير صالح." };
    }
    if (input.ends_at_local && !ends_at) {
      return { ok: false, error: "تاريخ نهاية الامتحان غير صالح." };
    }

    const parsed = quizUpsertSchema.safeParse({
      id: input.id || undefined,
      title: input.title,
      description: input.description || null,
      quiz_type: input.quiz_type,
      course_id: input.course_id || null,
      lesson_id: input.lesson_id || null,
      time_limit_minutes: input.time_limit_minutes,
      pass_score: input.pass_score,
      max_attempts: input.max_attempts,
      randomize_questions: input.randomize_questions,
      shuffle_options: input.shuffle_options,
      show_answers_mode: input.show_answers_mode,
      is_published: input.is_published,
      starts_at,
      ends_at,
    });

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "بيانات الامتحان غير صالحة.",
      };
    }

    const payload = {
      title: parsed.data.title,
      description: parsed.data.description || null,
      quiz_type: parsed.data.quiz_type,
      course_id: parsed.data.course_id,
      lesson_id:
        parsed.data.quiz_type === "comprehensive_exam"
          ? null
          : parsed.data.lesson_id,
      time_limit_minutes: parsed.data.time_limit_minutes,
      pass_score: parsed.data.pass_score,
      max_attempts: parsed.data.max_attempts,
      randomize_questions: parsed.data.randomize_questions,
      shuffle_options: parsed.data.shuffle_options,
      show_answers_mode: parsed.data.show_answers_mode,
      is_published: parsed.data.is_published,
      starts_at: parsed.data.starts_at ?? null,
      ends_at: parsed.data.ends_at ?? null,
    };

    if (parsed.data.id) {
      const { error } = await supabase
        .from("lesson_quizzes")
        .update(payload)
        .eq("id", parsed.data.id);

      if (error) {
        return { ok: false, error: `تعذر تحديث الامتحان: ${error.message}` };
      }

      revalidatePath("/quizzes");
      revalidatePath("/");
      return { ok: true, id: parsed.data.id };
    }

    const { data, error } = await supabase
      .from("lesson_quizzes")
      .insert(payload)
      .select("id")
      .single();

    if (error) {
      return { ok: false, error: `تعذر إنشاء الامتحان: ${error.message}` };
    }

    revalidatePath("/quizzes");
    revalidatePath("/");
    return { ok: true, id: data.id as string };
  } catch (err) {
    console.error("upsertQuizAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function deleteQuizAction(
  quizId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(quizId);
    if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

    const { error } = await supabase
      .from("lesson_quizzes")
      .delete()
      .eq("id", parsed.data);

    if (error) return { ok: false, error: error.message };

    revalidatePath("/quizzes");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("deleteQuizAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function upsertQuestionAction(input: {
  id?: string;
  quiz_id: string;
  question_type: string;
  question_text: string;
  options: string[];
  correct_index: number;
  points: number;
  explanation?: string | null;
  question_image_url?: string | null;
  explanation_audio_url?: string | null;
  sort_order?: number;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();

    const imageUrl = input.question_image_url
      ? sanitizeHttpUrl(input.question_image_url)
      : null;
    if (input.question_image_url && !imageUrl) {
      return { ok: false, error: "رابط صورة السؤال غير صالح." };
    }

    const audioUrl = input.explanation_audio_url
      ? sanitizeHttpUrl(input.explanation_audio_url)
      : null;
    if (input.explanation_audio_url && !audioUrl) {
      return { ok: false, error: "رابط صوت التفسير غير صالح." };
    }

    let normalizedOptions = input.options.map((o) => o.trim()).filter(Boolean);
    let correctIndex = Number(input.correct_index ?? 0);

    if (input.question_type === "true_false") {
      normalizedOptions = ["صح", "خطأ"];
      correctIndex = correctIndex === 1 ? 1 : 0;
    } else if (input.question_type === "essay") {
      normalizedOptions = [];
      correctIndex = 0;
    } else if (normalizedOptions.length < 2) {
      return {
        ok: false,
        error: "سؤال الاختيار من متعدد يتطلب خيارين على الأقل.",
      };
    } else if (correctIndex < 0 || correctIndex >= normalizedOptions.length) {
      return { ok: false, error: "رقم الإجابة الصحيحة خارج نطاق الخيارات." };
    }

    const parsed = quizQuestionUpsertSchema.safeParse({
      id: input.id || undefined,
      quiz_id: input.quiz_id,
      question_type: input.question_type,
      question_text: input.question_text,
      options: normalizedOptions,
      correct_index: correctIndex,
      points: input.points,
      explanation: input.explanation || null,
      question_image_url: imageUrl,
      explanation_audio_url: audioUrl,
      sort_order: input.sort_order,
    });

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "بيانات السؤال غير صالحة.",
      };
    }

    const payload = {
      quiz_id: parsed.data.quiz_id,
      question_type: parsed.data.question_type,
      question_text: parsed.data.question_text,
      options: parsed.data.options,
      correct_index: parsed.data.correct_index,
      points: parsed.data.points,
      explanation: parsed.data.explanation || null,
      question_image_url: parsed.data.question_image_url ?? null,
      explanation_audio_url: parsed.data.explanation_audio_url ?? null,
      ...(parsed.data.sort_order !== undefined
        ? { sort_order: parsed.data.sort_order }
        : {}),
    };

    if (parsed.data.id) {
      const { error } = await supabase
        .from("quiz_questions")
        .update(payload)
        .eq("id", parsed.data.id);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await supabase.from("quiz_questions").insert(payload);
      if (error) return { ok: false, error: error.message };
    }

    revalidatePath("/quizzes");
    return { ok: true };
  } catch (err) {
    console.error("upsertQuestionAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function deleteQuestionAction(
  questionId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(questionId);
    if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

    const { error } = await supabase
      .from("quiz_questions")
      .delete()
      .eq("id", parsed.data);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/quizzes");
    return { ok: true };
  } catch (err) {
    console.error("deleteQuestionAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function bulkImportQuestionsAction(
  quizId: string,
  rows: Array<{
    question_type?: string;
    question_text: string;
    options?: string[];
    correct_index?: number;
    points?: number;
    explanation?: string | null;
  }>
): Promise<{ ok: boolean; inserted?: number; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const validQuiz = uuidSchema.safeParse(quizId);
    if (!validQuiz.success) {
      return { ok: false, error: "معرّف الامتحان غير صالح." };
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: false, error: "لا توجد أسئلة للاستيراد." };
    }
    if (rows.length > 200) {
      return { ok: false, error: "الحد الأقصى للاستيراد في المرة الواحدة 200 سؤال." };
    }

    const toInsert = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const qType =
        r.question_type === "true_false" || r.question_type === "essay"
          ? r.question_type
          : "mcq";
      let opts = Array.isArray(r.options)
        ? r.options.map((o) => String(o ?? "").trim()).filter(Boolean)
        : [];
      let correctIdx = Number(r.correct_index ?? 0);

      if (qType === "true_false") {
        opts = ["صح", "خطأ"];
        correctIdx = correctIdx === 1 ? 1 : 0;
      } else if (qType === "essay") {
        opts = [];
        correctIdx = 0;
      } else if (opts.length < 2) {
        return {
          ok: false,
          error: `السؤال رقم ${i + 1}: يلزم خيارين على الأقل للاختيار من متعدد.`,
        };
      }

      const parsed = quizQuestionUpsertSchema.safeParse({
        quiz_id: validQuiz.data,
        question_type: qType,
        question_text: r.question_text,
        options: opts,
        correct_index: correctIdx,
        points: r.points ?? 1,
        explanation: r.explanation || null,
        sort_order: i,
      });

      if (!parsed.success) {
        return {
          ok: false,
          error: `السؤال رقم ${i + 1}: ${parsed.error.issues[0]?.message ?? "غير صالح"}`,
        };
      }

      toInsert.push({
        quiz_id: parsed.data.quiz_id,
        question_type: parsed.data.question_type,
        question_text: parsed.data.question_text,
        options: parsed.data.options,
        correct_index: parsed.data.correct_index,
        points: parsed.data.points,
        explanation: parsed.data.explanation || null,
        sort_order: i,
      });
    }

    const { error } = await supabase.from("quiz_questions").insert(toInsert);
    if (error) {
      return { ok: false, error: `تعذر الاستيراد: ${error.message}` };
    }

    revalidatePath("/quizzes");
    return { ok: true, inserted: toInsert.length };
  } catch (err) {
    console.error("bulkImportQuestionsAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع أثناء الاستيراد." };
  }
}

export async function gradeEssayAttemptAction(input: {
  attempt_id: string;
  essay_grades: Record<string, number>;
}): Promise<{
  ok: boolean;
  score?: number;
  percentage?: number;
  passed?: boolean;
  error?: string;
}> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = essayGradeSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "بيانات التصحيح غير صالحة.",
      };
    }

    const { data, error } = await supabase.rpc("teacher_grade_essay_attempt", {
      p_attempt_id: parsed.data.attempt_id,
      p_essay_grades: parsed.data.essay_grades,
    });

    if (error) {
      return { ok: false, error: `تعذر حفظ التصحيح: ${error.message}` };
    }

    const res = data as {
      ok?: boolean;
      error?: string;
      score?: number;
      percentage?: number;
      passed?: boolean;
    } | null;

    if (!res?.ok) {
      return { ok: false, error: res?.error ?? "تعذر حفظ التصحيح." };
    }

    revalidatePath("/quizzes");
    return {
      ok: true,
      score: res.score,
      percentage: res.percentage,
      passed: res.passed,
    };
  } catch (err) {
    console.error("gradeEssayAttemptAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function duplicateQuizAction(
  quizId: string
): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(quizId);
    if (!parsed.success) return { ok: false, error: "معرّف الامتحان غير صالح." };

    const { data: orig, error: fetchErr } = await supabase
      .from("lesson_quizzes")
      .select("*")
      .eq("id", parsed.data)
      .single();
    if (fetchErr || !orig) return { ok: false, error: "الامتحان غير موجود." };

    const { data: created, error: insertErr } = await supabase
      .from("lesson_quizzes")
      .insert({
        title: `${orig.title} (نسخة)`,
        description: orig.description,
        quiz_type: orig.quiz_type,
        course_id: orig.course_id,
        lesson_id: orig.lesson_id,
        time_limit_minutes: orig.time_limit_minutes,
        pass_score: orig.pass_score,
        max_attempts: orig.max_attempts,
        randomize_questions: orig.randomize_questions,
        shuffle_options: orig.shuffle_options,
        show_answers_mode: orig.show_answers_mode,
        is_published: false,
        starts_at: orig.starts_at,
        ends_at: orig.ends_at,
      })
      .select("id")
      .single();

    if (insertErr || !created) {
      return { ok: false, error: insertErr?.message ?? "تعذر تكرار الامتحان." };
    }

    const { data: qs } = await supabase
      .from("quiz_questions")
      .select("*")
      .eq("quiz_id", parsed.data)
      .order("sort_order");

    if (qs && qs.length > 0) {
      await supabase.from("quiz_questions").insert(
        qs.map((q) => ({
          quiz_id: created.id,
          question_type: q.question_type,
          question_text: q.question_text,
          options: q.options,
          correct_index: q.correct_index,
          points: q.points,
          explanation: q.explanation,
          question_image_url: q.question_image_url,
          explanation_audio_url: q.explanation_audio_url,
          sort_order: q.sort_order,
        }))
      );
    }

    revalidatePath("/quizzes");
    return { ok: true, id: created.id as string };
  } catch (err) {
    console.error("duplicateQuizAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function duplicateQuestionAction(
  questionId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(questionId);
    if (!parsed.success) return { ok: false, error: "معرّف السؤال غير صالح." };

    const { data: orig, error: fetchErr } = await supabase
      .from("quiz_questions")
      .select("*")
      .eq("id", parsed.data)
      .single();
    if (fetchErr || !orig) return { ok: false, error: "السؤال غير موجود." };

    const { error } = await supabase.from("quiz_questions").insert({
      quiz_id: orig.quiz_id,
      question_type: orig.question_type,
      question_text: `${orig.question_text} (نسخة)`,
      options: orig.options,
      correct_index: orig.correct_index,
      points: orig.points,
      explanation: orig.explanation,
      question_image_url: orig.question_image_url,
      explanation_audio_url: orig.explanation_audio_url,
      sort_order: Number(orig.sort_order ?? 0) + 1,
    });

    if (error) return { ok: false, error: error.message };
    revalidatePath("/quizzes");
    return { ok: true };
  } catch (err) {
    console.error("duplicateQuestionAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}

export async function moveQuestionAction(
  questionId: string,
  dir: "up" | "down"
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { supabase } = await requireTeacher();
    const parsed = uuidSchema.safeParse(questionId);
    if (!parsed.success) return { ok: false, error: "معرّف غير صالح." };

    const { data: item } = await supabase
      .from("quiz_questions")
      .select("id, quiz_id")
      .eq("id", parsed.data)
      .single();
    if (!item) return { ok: false, error: "السؤال غير موجود." };

    const { data: siblings } = await supabase
      .from("quiz_questions")
      .select("id")
      .eq("quiz_id", item.quiz_id)
      .order("sort_order")
      .order("created_at");
    if (!siblings) return { ok: false, error: "تعذر الترتيب." };

    const ids = siblings.map((s) => s.id as string);
    const i = ids.indexOf(parsed.data);
    const j = dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return { ok: true };

    [ids[i], ids[j]] = [ids[j], ids[i]];
    await Promise.all(
      ids.map((sid, idx) =>
        supabase
          .from("quiz_questions")
          .update({ sort_order: idx })
          .eq("id", sid)
      )
    );

    revalidatePath("/quizzes");
    return { ok: true };
  } catch (err) {
    console.error("moveQuestionAction error:", err);
    return { ok: false, error: "حدث خطأ غير متوقع." };
  }
}
