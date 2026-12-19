"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { editItem } from "./actions";
import MediaUploadField from "./MediaUploadField";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#121520] px-3 py-2 text-sm text-white placeholder:text-gray-400 outline-none focus:border-brand focus:ring-2 focus:ring-brand/30";

export default function EditToggle({
  table,
  id,
  title,
  description,
  subject,
  teacherName,
  price,
  coverUrl,
  unitTitle,
  videoUrl,
  homeworkTitle,
  homeworkUrl,
}: {
  table: "courses" | "lessons";
  id: string;
  title: string;
  description: string | null;
  subject?: string | null;
  teacherName?: string | null;
  price?: number | string | null;
  coverUrl?: string | null;
  unitTitle?: string | null;
  videoUrl?: string | null;
  homeworkTitle?: string | null;
  homeworkUrl?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        onClick={() => {
          setError(null);
          setOpen(!open);
        }}
        className="rounded-full bg-brand/15 px-3 py-1 text-xs font-semibold text-brand transition hover:bg-brand/25 active:scale-95"
      >
        {open ? "إلغاء" : "تعديل"}
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-3xl border border-white/15 bg-[#181c2c] p-6 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold">
                {table === "courses" ? "تعديل بيانات الكورس" : "تعديل بيانات المحاضرة"}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-gray-300 hover:bg-white/20"
              >
                إغلاق
              </button>
            </div>

            <input type="hidden" name="table" value={table} />
            <input type="hidden" name="id" value={id} />

            <div>
              <label className="mb-1 block text-xs text-gray-300">العنوان</label>
              <input
                name="title"
                required
                defaultValue={title}
                placeholder="العنوان"
                className={fieldClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-gray-300">الوصف</label>
              <input
                name="description"
                defaultValue={description ?? ""}
                placeholder="وصف (اختياري)"
                className={fieldClass}
              />
            </div>

            {table === "courses" && (
              <>
                <div className="grid gap-2 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs text-gray-300">المادة</label>
                    <input
                      name="subject"
                      defaultValue={subject ?? ""}
                      placeholder="المادة"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-gray-300">المدرّس</label>
                    <input
                      name="teacher_name"
                      defaultValue={teacherName ?? ""}
                      placeholder="اسم المدرّس"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-gray-300">السعر (ج.م)</label>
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
                <MediaUploadField
                  name="cover_url"
                  defaultValue={coverUrl}
                  bucket="course-covers"
                  folder={id}
                  accept="image/*"
                  placeholder="رابط صورة الغلاف (اختياري)"
                  label="أو اختر صورة غلاف جديدة من الجهاز:"
                />
              </>
            )}

            {table === "lessons" && (
              <>
                <div>
                  <label className="mb-1 block text-xs text-gray-300">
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
                  <label className="mb-1 block text-xs text-gray-300">
                    رابط الفيديو (Bunny Stream / HLS .m3u8 / YouTube / Vimeo / MP4)
                  </label>
                  <input
                    name="video_url"
                    type="text"
                    dir="ltr"
                    defaultValue={videoUrl ?? ""}
                    placeholder="https://iframe.mediadelivery.net/embed/... أو .m3u8 أو YouTube"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-gray-300">عنوان الواجب</label>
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
              <p className="rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full border border-white/15 px-5 py-2 text-xs font-semibold text-gray-300 hover:bg-white/10"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-brand px-6 py-2 text-xs font-semibold text-white transition hover:bg-brand-dark active:scale-95 disabled:opacity-60"
              >
                {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
