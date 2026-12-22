import { z } from "zod";

export const uuidSchema = z.string().uuid("معرّف غير صالح");

export const videoProviderSchema = z.enum(["direct", "bunny", "youtube_free"]);
export type VideoProvider = z.infer<typeof videoProviderSchema>;

export const quizTypeSchema = z.enum([
  "lesson_quiz",
  "comprehensive_exam",
  "homework_mcq",
]);
export type QuizType = z.infer<typeof quizTypeSchema>;

export const showAnswersModeSchema = z.enum([
  "immediately",
  "after_end",
  "never",
]);
export type ShowAnswersMode = z.infer<typeof showAnswersModeSchema>;

export const questionTypeSchema = z.enum(["mcq", "true_false", "essay"]);
export type QuestionType = z.infer<typeof questionTypeSchema>;

export const homeworkReviewStatusSchema = z.enum([
  "approved",
  "needs_revision",
]);

export const platformSettingsSchema = z.object({
  platform_name: z
    .string()
    .trim()
    .min(1, "اسم المنصة مطلوب")
    .max(80, "اسم المنصة طويل جداً"),
  vodafone_cash_number: z.string().trim().max(40),
  instapay_handle: z.string().trim().max(80),
  support_whatsapp: z.string().trim().max(40),
  default_max_devices: z.coerce
    .number()
    .int()
    .min(1, "سقف الأجهزة بين 1 و 10")
    .max(10, "سقف الأجهزة بين 1 و 10"),
  default_lecture_views: z.coerce
    .number()
    .int()
    .min(1, "عدد المشاهدات بين 1 و 100")
    .max(100, "عدد المشاهدات بين 1 و 100"),
  default_lecture_validity_days: z.coerce
    .number()
    .int()
    .min(1, "الصلاحية بين 1 و 365 يوم")
    .max(365, "الصلاحية بين 1 و 365 يوم"),
});

export const studentSecurityUpdateSchema = z.object({
  user_id: uuidSchema,
  max_devices: z.coerce
    .number()
    .int()
    .min(1, "سقف الأجهزة يجب أن يكون بين 1 و 5")
    .max(5, "سقف الأجهزة يجب أن يكون بين 1 و 5"),
  is_banned: z.boolean(),
  ban_reason: z.string().trim().max(300).optional().nullable(),
});

export const lessonExtensionSchema = z
  .object({
    user_id: uuidSchema,
    lesson_id: uuidSchema,
    extra_views: z.coerce.number().int().min(0).max(50),
    extend_days: z.coerce.number().int().min(0).max(365),
  })
  .refine((v) => v.extra_views > 0 || v.extend_days > 0, {
    message: "أدخل مشاهدات إضافية أو أيام تمديد (قيمة واحدة على الأقل > 0).",
  });

export const lessonOverrideSchema = z.object({
  user_id: uuidSchema,
  lesson_id: uuidSchema,
  unlock: z.boolean(),
  reason: z.string().trim().max(250).optional().nullable(),
});

export const lessonAdvancedFieldsSchema = z.object({
  video_provider: videoProviderSchema.default("direct"),
  bunny_video_id: z.string().trim().max(120).optional().nullable(),
  duration_seconds: z.coerce.number().int().min(0).max(86400).default(0),
  max_views: z.union([z.null(), z.coerce.number().int().min(1).max(100)]),
  validity_days: z.union([z.null(), z.coerce.number().int().min(1).max(365)]),
  min_watch_percent_to_unlock_next: z.coerce
    .number()
    .int()
    .min(0)
    .max(100)
    .default(75),
  required_quiz_id: z.union([z.null(), uuidSchema]),
  require_homework_submission: z.boolean().default(false),
});

export const bunnyUploadInitSchema = z.object({
  title: z.string().trim().min(1, "عنوان الفيديو مطلوب").max(200),
});

export const quizUpsertSchema = z.object({
  id: uuidSchema.optional(),
  title: z.string().trim().min(2, "عنوان الامتحان مطلوب").max(160),
  description: z.string().trim().max(1000).optional().nullable(),
  quiz_type: quizTypeSchema.default("lesson_quiz"),
  course_id: z.union([z.null(), uuidSchema]),
  lesson_id: z.union([z.null(), uuidSchema]),
  time_limit_minutes: z.coerce.number().int().min(1).max(180).default(15),
  pass_score: z.coerce.number().int().min(0).max(100).default(60),
  max_attempts: z.coerce.number().int().min(1).max(20).default(1),
  randomize_questions: z.boolean().default(true),
  shuffle_options: z.boolean().default(true),
  show_answers_mode: showAnswersModeSchema.default("immediately"),
  is_published: z.boolean().default(true),
  starts_at: z.string().datetime().nullable().optional(),
  ends_at: z.string().datetime().nullable().optional(),
});

export const quizQuestionUpsertSchema = z.object({
  id: uuidSchema.optional(),
  quiz_id: uuidSchema,
  question_type: questionTypeSchema.default("mcq"),
  question_text: z.string().trim().min(1, "نص السؤال مطلوب").max(4000),
  options: z.array(z.string().trim().max(1000)).max(6),
  correct_index: z.coerce.number().int().min(0).max(5).default(0),
  points: z.coerce.number().positive("الدرجة يجب أن تكون أكبر من صفر").max(1000).default(1),
  explanation: z.string().trim().max(2000).optional().nullable(),
  question_image_url: z.string().url().nullable().optional(),
  explanation_audio_url: z.string().url().nullable().optional(),
  sort_order: z.coerce.number().int().min(0).max(10000).optional(),
});

export const essayGradeSchema = z.object({
  attempt_id: uuidSchema,
  essay_grades: z.record(z.string(), z.coerce.number().min(0).max(1000)),
});

export const homeworkReviewSchema = z.object({
  submission_id: uuidSchema,
  status: homeworkReviewStatusSchema,
  grade: z.union([z.null(), z.coerce.number().min(0).max(1000)]),
  feedback: z.string().trim().max(2000).optional().nullable(),
});
