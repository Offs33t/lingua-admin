"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { editItem } from "./actions";
import MediaUploadField from "./MediaUploadField";
import BunnyUploadField from "./BunnyUploadField";
import SlideOverDrawer from "./components/SlideOverDrawer";
import { utcIsoToCairoLocalInput } from "@/lib/datetime";

const fieldClass =
  "w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25";

export type QuizOption = {
  id: string;
  title: string;
};

export default function EditToggle({
  table,
  id,
  title,
  description,
  subject,
  teacherName,
  price,
  coverUrl,
  enforceSequentialGating,
  unitTitle,
  videoUrl,
  videoProvider,
  bunnyVideoId,
  durationSeconds,
  maxViews,
  validityDays,
  publishAt,
  minWatchPercentToUnlockNext,
  requiredQuizId,
  requireHomeworkSubmission,
  homeworkTitle,
  homeworkUrl,
  availableQuizzes,
}: {
  table: "courses" | "lessons";
  id: string;
  title: string;
  description: string | null;
  subject?: string | null;
  teacherName?: string | null;
  price?: number | string | null;
  coverUrl?: string | null;
  enforceSequentialGating?: boolean | null;
  unitTitle?: string | null;
  videoUrl?: string | null;
  videoProvider?: string | null;
  bunnyVideoId?: string | null;
  durationSeconds?: number | null;
  maxViews?: number | null;
  validityDays?: number | null;
  publishAt?: string | null;
  minWatchPercentToUnlockNext?: number | null;
  requiredQuizId?: string | null;
  requireHomeworkSubmission?: boolean | null;
  homeworkTitle?: string | null;
  homeworkUrl?: string | null;
  availableQuizzes?: QuizOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState<string>(
    videoProvider === "bunny" || videoProvider === "youtube_free"
      ? videoProvider
      : "direct"
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await editItem(fd);
    setSaving(false);
    if (!res?.ok) {
      setError(res?.error ?? "تعذر حفظ التعديلات.");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setError(null);
          setOpen(true);
        }}
        className="rounded-lg border border-[#F43F5E]/30 bg-[#F43F5E]/15 px-2.5 py-1 text-xs font-semibold text-[#F43F5E] transition hover:bg-[#F43F5E]/25 active:scale-95"
      >
        تعديل
      </button>

      <SlideOverDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={
          table === "courses" ? "تعديل بيانات الكورس" : "تعديل بيانات المحاضرة"
        }
        subtitle={title}
        widthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="hidden" name="table" value={table} />
          <input type="hidden" name="id" value={id} />

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              العنوان
            </label>
            <input
              name="title"
              required
              defaultValue={title}
              placeholder="العنوان"
              className={fieldClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              الوصف
            </label>
            <input
              name="description"
              defaultValue={description ?? ""}
              placeholder="وصف (اختياري)"
              className={fieldClass}
            />
          </div>

          {table === "courses" && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    المادة
                  </label>
                  <input
                    name="subject"
                    defaultValue={subject ?? ""}
                    placeholder="المادة"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    المدرّس
                  </label>
                  <input
                    name="teacher_name"
                    defaultValue={teacherName ?? ""}
                    placeholder="اسم المدرّس"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    السعر (ج.م)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    name="price"
                    defaultValue={String(price ?? 0)}
                    placeholder="0 = مجاني"
                    className={fieldClass}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#090A0F] px-3.5 py-2.5 text-xs font-semibold text-slate-200">
                <input
                  type="checkbox"
                  name="enforce_sequential_gating"
                  defaultChecked={Boolean(enforceSequentialGating)}
                  className="h-4 w-4 accent-[#F43F5E]"
                />
                تفعيل المسار الإلزامي (لا تفتح المحاضرة التالية إلا بعد استيفاء شروط السابقة)
              </label>
              <MediaUploadField
                name="cover_url"
                defaultValue={coverUrl}
                bucket="course-covers"
                folder={id}
                placeholder="رابط صورة الغلاف (اختياري)"
                label="أو اختر صورة غلاف جديدة من الجهاز:"
              />
            </>
          )}

          {table === "lessons" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    اسم الوحدة / القسم (اختياري)
                  </label>
                  <input
                    name="unit_title"
                    type="text"
                    defaultValue={unitTitle ?? ""}
                    placeholder="مثلاً: الوحدة الأولى - الأساسيات"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    مزوّد الفيديو (video_provider)
                  </label>
                  <select
                    name="video_provider"
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    className={fieldClass}
                  >
                    <option value="direct">رابط مباشر / HLS (direct)</option>
                    <option value="bunny">Bunny Stream محمي (bunny)</option>
                    <option value="youtube_free">
                      يوتيوب مجاني (youtube_free)
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  رابط الفيديو (HLS .m3u8 / YouTube / MP4)
                </label>
                <input
                  name="video_url"
                  type="text"
                  dir="ltr"
                  defaultValue={videoUrl ?? ""}
                  placeholder="https://..."
                  className={fieldClass}
                />
              </div>

              <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/[0.06] p-3.5">
                <label className="mb-1.5 block text-xs font-bold text-indigo-300">
                  Bunny Stream Video (رفع TUS أو إدخال GUID)
                </label>
                <BunnyUploadField
                  name="bunny_video_id"
                  defaultValue={bunnyVideoId}
                  titleHint={title}
                  onUploaded={() => setProvider("bunny")}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    المدة (بالثواني)
                  </label>
                  <input
                    name="duration_seconds"
                    type="number"
                    min={0}
                    defaultValue={String(durationSeconds ?? 0)}
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    حد المشاهدات (1-100)
                  </label>
                  <input
                    name="max_views"
                    type="number"
                    min={1}
                    max={100}
                    defaultValue={maxViews ?? ""}
                    placeholder="افتراضي المنصة"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    الصلاحية بالأيام (1-365)
                  </label>
                  <input
                    name="validity_days"
                    type="number"
                    min={1}
                    max={365}
                    defaultValue={validityDays ?? ""}
                    placeholder="افتراضي المنصة"
                    className={fieldClass}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    جدولة النشر (توقيت القاهرة)
                  </label>
                  <input
                    name="publish_at"
                    type="datetime-local"
                    dir="ltr"
                    defaultValue={utcIsoToCairoLocalInput(publishAt)}
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    أقل نسبة مشاهدة لفتح التالي (%)
                  </label>
                  <input
                    name="min_watch_percent_to_unlock_next"
                    type="number"
                    min={0}
                    max={100}
                    defaultValue={String(minWatchPercentToUnlockNext ?? 75)}
                    className={fieldClass}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    الاختبار الإلزامي لفتح التالي
                  </label>
                  <select
                    name="required_quiz_id"
                    defaultValue={requiredQuizId ?? ""}
                    className={fieldClass}
                  >
                    <option value="">بدون اختبار إلزامي</option>
                    {(availableQuizzes ?? []).map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.title}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 self-end rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2.5 text-xs font-semibold text-slate-200">
                  <input
                    type="checkbox"
                    name="require_homework_submission"
                    defaultChecked={Boolean(requireHomeworkSubmission)}
                    className="h-4 w-4 accent-[#F43F5E]"
                  />
                  إلزامية تسليم الواجب لفتح التالي
                </label>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  عنوان الواجب
                </label>
                <input
                  name="homework_title"
                  defaultValue={homeworkTitle ?? ""}
                  placeholder="عنوان الواجب (اختياري)"
                  className={fieldClass}
                />
              </div>
              <MediaUploadField
                name="homework_url"
                defaultValue={homeworkUrl}
                bucket="lesson-homework"
                folder={id}
                placeholder="رابط ملف الواجب (اختياري)"
                label="أو ارفع ملف واجب جديد من الجهاز:"
              />
            </>
          )}

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-white/[0.08] px-5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/[0.06]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#F43F5E] px-6 py-2 text-xs font-bold text-white transition hover:bg-[#E11D48] active:scale-95 disabled:opacity-60"
            >
              {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
            </button>
          </div>
        </form>
      </SlideOverDrawer>
    </>
  );
}
