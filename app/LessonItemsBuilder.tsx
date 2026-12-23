"use client";

import { useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ClipboardCheck,
  Copy,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Layers,
  Pencil,
  PlayCircle,
  Sparkles,
  StickyNote,
  Trash2,
  Unlock,
  Video,
} from "lucide-react";
import SlideOverDrawer from "./components/SlideOverDrawer";
import ConfirmDialog from "./components/ConfirmDialog";
import MathText from "./components/MathText";
import MediaUploadField from "./MediaUploadField";
import BunnyUploadField from "./BunnyUploadField";
import LinguaBrandMotion from "@/components/LinguaBrandMotion";
import type { QuizOption } from "./EditToggle";
import { utcIsoToCairoLocalInput } from "@/lib/datetime";
import {
  applyStandardLessonTemplateAction,
  deleteLessonItemAction,
  duplicateLessonItemAction,
  listLessonItemsAction,
  reorderLessonItemsAction,
  toggleLessonItemFlagAction,
  upsertLessonItemAction,
  type LessonItemRecord,
  type LessonItemType,
} from "./lesson-items-actions";

const input =
  "w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25";

const TYPE_META: Record<
  LessonItemType,
  { label: string; badgeClass: string; defaultTitle: string }
> = {
  video_explanation: {
    label: "فيديو شرح",
    badgeClass: "bg-indigo-500/20 text-indigo-300",
    defaultTitle: "فيديو الشرح",
  },
  video_homework_solution: {
    label: "فيديو حل الواجب",
    badgeClass: "bg-sky-500/20 text-sky-300",
    defaultTitle: "فيديو حل الواجب",
  },
  video_review: {
    label: "فيديو مراجعة",
    badgeClass: "bg-violet-500/20 text-violet-300",
    defaultTitle: "فيديو مراجعة إضافي",
  },
  homework: {
    label: "واجب منزلي",
    badgeClass: "bg-[#F43F5E]/20 text-[#F43F5E]",
    defaultTitle: "واجب جديد",
  },
  attachment: {
    label: "ملف / مذكرة PDF",
    badgeClass: "bg-amber-500/20 text-amber-300",
    defaultTitle: "مذكرة الحصة",
  },
  quiz: {
    label: "امتحان / كويز",
    badgeClass: "bg-emerald-500/20 text-emerald-300",
    defaultTitle: "اختبار الحصة",
  },
  note: {
    label: "ملاحظة / معادلات",
    badgeClass: "bg-slate-500/20 text-slate-200",
    defaultTitle: "تنبيه وملاحظات هامة",
  },
};

function TypeIcon({ type }: { type: LessonItemType }) {
  const cls = "h-3.5 w-3.5 shrink-0";
  switch (type) {
    case "video_explanation":
      return <PlayCircle className={cls} />;
    case "video_homework_solution":
      return <Video className={cls} />;
    case "video_review":
      return <BookOpen className={cls} />;
    case "homework":
      return <ClipboardCheck className={cls} />;
    case "attachment":
      return <FileText className={cls} />;
    case "quiz":
      return <Sparkles className={cls} />;
    case "note":
      return <StickyNote className={cls} />;
  }
}

export default function LessonItemsBuilder({
  lessonId,
  lessonTitle,
  courseId,
  availableQuizzes,
}: {
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  availableQuizzes: QuizOption[];
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<LessonItemRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Drag & drop state
  const [dragId, setDragId] = useState<string | null>(null);

  // Delete confirm state
  const [deleteTarget, setDeleteTarget] = useState<LessonItemRecord | null>(
    null
  );

  // Add / Edit form state
  const [formMode, setFormMode] = useState<"closed" | "add" | "edit">("closed");
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [itemType, setItemType] = useState<LessonItemType>("video_explanation");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [bunnyVideoId, setBunnyVideoId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [quizId, setQuizId] = useState("");
  const [maxScore, setMaxScore] = useState("10");
  const [dueAtLocal, setDueAtLocal] = useState("");
  const [contentMarkdown, setContentMarkdown] = useState("");
  const [isVisible, setIsVisible] = useState(true);
  const [isFreePreview, setIsFreePreview] = useState(false);
  const [isRequired, setIsRequired] = useState(false);

  async function refreshItems() {
    setLoading(true);
    const res = await listLessonItemsAction(lessonId);
    setLoading(false);
    if (res.ok) {
      setItems(res.items ?? []);
    } else {
      setMsg({ type: "error", text: res.error ?? "تعذر تحميل العناصر." });
    }
  }

  function openNewForm(type: LessonItemType) {
    const sameTypeCount = items.filter((i) => i.item_type === type).length;
    setFormMode("add");
    setEditId(undefined);
    setItemType(type);
    setTitle(
      type === "homework"
        ? `واجب ${sameTypeCount + 1}`
        : TYPE_META[type].defaultTitle
    );
    setDescription("");
    setVideoUrl("");
    setBunnyVideoId("");
    setDurationMinutes("");
    setFileUrl("");
    setQuizId("");
    setMaxScore("10");
    setDueAtLocal("");
    setContentMarkdown("");
    setIsVisible(true);
    setIsFreePreview(false);
    setIsRequired(type === "homework" || type === "video_explanation");
    setMsg(null);
  }

  function openEditForm(item: LessonItemRecord) {
    setFormMode("edit");
    setEditId(item.id);
    setItemType(item.item_type);
    setTitle(item.title);
    setDescription(item.description ?? "");
    setVideoUrl(item.video_url ?? "");
    setBunnyVideoId(item.bunny_video_id ?? "");
    setDurationMinutes(
      item.duration_minutes !== null && item.duration_minutes !== undefined
        ? String(item.duration_minutes)
        : ""
    );
    setFileUrl(item.file_url ?? "");
    setQuizId(item.quiz_id ?? "");
    setMaxScore(
      item.max_score !== null && item.max_score !== undefined
        ? String(item.max_score)
        : "10"
    );
    setDueAtLocal(utcIsoToCairoLocalInput(item.due_at));
    setContentMarkdown(item.content_markdown ?? "");
    setIsVisible(item.is_visible);
    setIsFreePreview(item.is_free_preview);
    setIsRequired(item.is_required);
    setMsg(null);
  }

  function handleSaveForm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const submittedBunnyId =
      String(fd.get("bunny_video_id") ?? bunnyVideoId).trim() || null;
    const submittedFileUrl =
      String(fd.get("file_url") ?? fileUrl).trim() || null;

    setMsg(null);
    startTransition(async () => {
      const res = await upsertLessonItemAction({
        id: editId,
        lesson_id: lessonId,
        item_type: itemType,
        title,
        description: description || null,
        is_visible: isVisible,
        is_free_preview: isFreePreview,
        is_required: isRequired,
        video_url: videoUrl || null,
        bunny_video_id: submittedBunnyId,
        duration_minutes: durationMinutes ? Number(durationMinutes) : null,
        file_url: submittedFileUrl,
        quiz_id: quizId || null,
        max_score: maxScore ? Number(maxScore) : 10,
        due_at_local: dueAtLocal || null,
        content_markdown: contentMarkdown || null,
      });

      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر حفظ العنصر." });
        return;
      }

      setFormMode("closed");
      setMsg({
        type: "success",
        text: editId ? "تم تحديث العنصر بنجاح ✓" : "تمت إضافة العنصر بنجاح ✓",
      });
      await refreshItems();
    });
  }

  function commitOrder(nextList: LessonItemRecord[]) {
    setItems(nextList);
    startTransition(async () => {
      const res = await reorderLessonItemsAction({
        lesson_id: lessonId,
        ordered_ids: nextList.map((x) => x.id),
      });
      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر حفظ الترتيب." });
        await refreshItems();
      }
    });
  }

  function moveBy(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[idx], next[target]] = [next[target], next[idx]];
    commitOrder(next);
  }

  function handleDrop(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const fromIdx = items.findIndex((i) => i.id === dragId);
    const toIdx = items.findIndex((i) => i.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...items];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setDragId(null);
    commitOrder(next);
  }

  const isVideoType =
    itemType === "video_explanation" ||
    itemType === "video_homework_solution" ||
    itemType === "video_review";

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
          void refreshItems();
        }}
        className="flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-xs font-bold text-indigo-300 transition hover:bg-indigo-500/25 active:scale-95"
      >
        <Layers className="h-3.5 w-3.5" />
        <span>عناصر الحصة</span>
      </button>

      <SlideOverDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={`استوديو بناء الحصة: ${lessonTitle}`}
        subtitle="أضف فيديوهات، مذكرات، عدة واجبات، امتحانات، وملاحظات ورتّبها بالسحب أو الأسهم"
        widthClass="max-w-3xl"
      >
        <div className="space-y-5">
          {/* Quick-Add Toolbar + Standard Template */}
          <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#090A0F]/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-300">
                إضافة عنصر جديد داخل الحصة:
              </p>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setMsg(null);
                  startTransition(async () => {
                    const res = await applyStandardLessonTemplateAction(lessonId);
                    if (!res.ok) {
                      setMsg({
                        type: "error",
                        text: res.error ?? "تعذر تطبيق القالب.",
                      });
                      return;
                    }
                    setMsg({
                      type: "success",
                      text: "تمت إضافة القالب القياسي (شرح + مذكرة + واجب + حل الواجب) ✓",
                    });
                    await refreshItems();
                  });
                }}
                className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                قالب حصة قياسي
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  "video_explanation",
                  "video_homework_solution",
                  "video_review",
                  "homework",
                  "attachment",
                  "quiz",
                  "note",
                ] as LessonItemType[]
              ).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => openNewForm(t)}
                  className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#11131C] px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-[#F43F5E]/40 hover:text-white active:scale-95"
                >
                  <TypeIcon type={t} />
                  <span>+ {TYPE_META[t].label}</span>
                </button>
              ))}
            </div>
          </div>

          {msg && (
            <p
              className={`rounded-xl border px-4 py-2 text-xs font-semibold ${
                msg.type === "success"
                  ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                  : "border-rose-500/30 bg-rose-500/15 text-rose-300"
              }`}
            >
              {msg.text}
            </p>
          )}

          {/* Add / Edit Item Form */}
          {formMode !== "closed" && (
            <form
              key={`${formMode}-${editId ?? itemType}`}
              onSubmit={handleSaveForm}
              className="space-y-3.5 rounded-2xl border border-[#F43F5E]/35 bg-[#090A0F]/90 p-4"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                <p className="text-xs font-bold text-[#F43F5E]">
                  {formMode === "edit" ? "تعديل العنصر" : "إضافة عنصر جديد"} —{" "}
                  {TYPE_META[itemType].label}
                </p>
                <button
                  type="button"
                  onClick={() => setFormMode("closed")}
                  className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                >
                  إلغاء
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    نوع العنصر
                  </label>
                  <select
                    value={itemType}
                    onChange={(e) =>
                      setItemType(e.target.value as LessonItemType)
                    }
                    className={input}
                  >
                    {Object.entries(TYPE_META).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    العنوان
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="عنوان العنصر"
                    className={input}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  وصف مختصر (اختياري)
                </label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="وصف يظهر للطالب"
                  className={input}
                />
              </div>

              {isVideoType && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-300">
                        رابط الفيديو (HLS / MP4 / YouTube)
                      </label>
                      <input
                        dir="ltr"
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="https://..."
                        className={input}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-300">
                        المدة بالدقائق (اختياري)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(e.target.value)}
                        placeholder="مثلاً: 45"
                        className={input}
                      />
                    </div>
                  </div>
                  <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/[0.06] p-3">
                    <label className="mb-1 block text-xs font-bold text-indigo-300">
                      أو رفع مباشر إلى Bunny Stream (TUS)
                    </label>
                    <BunnyUploadField
                      name="bunny_video_id"
                      defaultValue={bunnyVideoId}
                      titleHint={title || lessonTitle}
                      onUploaded={(vid) => setBunnyVideoId(vid)}
                    />
                  </div>
                </>
              )}

              {(itemType === "homework" || itemType === "attachment") && (
                <MediaUploadField
                  name="file_url"
                  defaultValue={fileUrl}
                  bucket="lesson-homework"
                  folder={courseId}
                  placeholder="رابط ملف PDF أو صورة"
                  label="أو ارفع ملف من الجهاز:"
                />
              )}

              {itemType === "homework" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      الدرجة العظمى للواجب
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={maxScore}
                      onChange={(e) => setMaxScore(e.target.value)}
                      className={input}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      آخر موعد للتسليم (توقيت القاهرة)
                    </label>
                    <input
                      type="datetime-local"
                      dir="ltr"
                      value={dueAtLocal}
                      onChange={(e) => setDueAtLocal(e.target.value)}
                      className={input}
                    />
                  </div>
                </div>
              )}

              {itemType === "quiz" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    اختر الامتحان / الكويز المرتبط
                  </label>
                  <select
                    value={quizId}
                    onChange={(e) => setQuizId(e.target.value)}
                    className={input}
                  >
                    <option value="">اختر امتحاناً...</option>
                    {availableQuizzes.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {itemType === "note" && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-300">
                    محتوى الملاحظة (يدعم معادلات الرياضيات والكيمياء KaTeX)
                  </label>
                  <textarea
                    rows={4}
                    value={contentMarkdown}
                    onChange={(e) => setContentMarkdown(e.target.value)}
                    placeholder="اكتب ملاحظاتك أو قوانين الدرس مثل $\ce{H2O}$ أو $E=mc^2$"
                    className={input}
                  />
                  {contentMarkdown.trim() && (
                    <div className="rounded-xl border border-indigo-500/30 bg-[#11131C] p-3 text-sm">
                      <p className="mb-1 text-[11px] font-bold text-indigo-300">
                        معاينة حية:
                      </p>
                      <MathText text={contentMarkdown} />
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-slate-200">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isVisible}
                    onChange={(e) => setIsVisible(e.target.checked)}
                    className="h-4 w-4 accent-[#F43F5E]"
                  />
                  ظاهر للطلاب
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isFreePreview}
                    onChange={(e) => setIsFreePreview(e.target.checked)}
                    className="h-4 w-4 accent-[#F43F5E]"
                  />
                  معاينة مجانية (لغير المشتركين)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isRequired}
                    onChange={(e) => setIsRequired(e.target.checked)}
                    className="h-4 w-4 accent-[#F43F5E]"
                  />
                  عنصر إلزامي
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-white/[0.08] pt-3">
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-[#F43F5E] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-50"
                >
                  {isPending
                    ? "جاري الحفظ..."
                    : formMode === "edit"
                    ? "حفظ التعديلات"
                    : "إضافة العنصر"}
                </button>
              </div>
            </form>
          )}

          {/* Ordered Items List (Drag & Drop + Up/Down) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-300">
                عناصر الحصة المرتّبة ({items.length})
              </p>
              {(loading || isPending) && (
                <LinguaBrandMotion variant="mini" label="جاري التحديث..." />
              )}
            </div>

            {!loading && items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/[0.1] py-10 text-center text-xs text-slate-400">
                لا توجد عناصر مخصصة داخل هذه الحصة بعد — اختر عنصراً من الأعلى أو اضغط «قالب حصة قياسي».
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((item, idx) => {
                  const meta = TYPE_META[item.item_type];
                  return (
                    <li
                      key={item.id}
                      draggable
                      onDragStart={() => setDragId(item.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDrop(item.id)}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 transition ${
                        dragId === item.id
                          ? "border-[#F43F5E] bg-[#F43F5E]/10"
                          : "border-white/[0.08] bg-[#090A0F]/80 hover:border-white/20"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          title="اسحب لإعادة الترتيب"
                          className="cursor-grab text-slate-500 hover:text-slate-300"
                        >
                          <GripVertical className="h-4 w-4" />
                        </span>
                        <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-bold text-slate-400">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                            >
                              <TypeIcon type={item.item_type} />
                              {meta.label}
                            </span>
                            <span className="truncate text-xs font-bold text-white">
                              {item.title}
                            </span>
                            {!item.is_visible && (
                              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-400">
                                مخفي
                              </span>
                            )}
                            {item.is_free_preview && (
                              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                معاينة مجانية
                              </span>
                            )}
                            {item.is_required && (
                              <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                                إلزامي
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          title="تحريك لأعلى"
                          disabled={idx === 0 || isPending}
                          onClick={() => moveBy(idx, -1)}
                          className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-slate-300 hover:bg-white/10 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="تحريك لأسفل"
                          disabled={idx === items.length - 1 || isPending}
                          onClick={() => moveBy(idx, 1)}
                          className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-slate-300 hover:bg-white/10 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title={item.is_visible ? "إخفاء" : "إظهار"}
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await toggleLessonItemFlagAction({
                                id: item.id,
                                field: "is_visible",
                                value: !item.is_visible,
                              });
                              await refreshItems();
                            })
                          }
                          className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-slate-300 hover:bg-white/10"
                        >
                          {item.is_visible ? (
                            <Eye className="h-3.5 w-3.5 text-emerald-300" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="تبديل المعاينة المجانية"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await toggleLessonItemFlagAction({
                                id: item.id,
                                field: "is_free_preview",
                                value: !item.is_free_preview,
                              });
                              await refreshItems();
                            })
                          }
                          className={`rounded-lg border border-white/[0.08] p-1.5 transition ${
                            item.is_free_preview
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-white/[0.04] text-slate-400 hover:bg-white/10"
                          }`}
                        >
                          <Unlock className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="تكرار العنصر"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await duplicateLessonItemAction(item.id);
                              await refreshItems();
                            })
                          }
                          className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-slate-300 hover:bg-white/10"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="تعديل"
                          onClick={() => openEditForm(item)}
                          className="rounded-lg bg-[#F43F5E]/15 p-1.5 text-[#F43F5E] hover:bg-[#F43F5E]/25"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="حذف"
                          onClick={() => setDeleteTarget(item)}
                          className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </SlideOverDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف عنصر من الحصة"
        message={`هل أنت متأكد من حذف "${deleteTarget?.title ?? ""}"؟`}
        confirmLabel="حذف العنصر"
        loading={isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const id = deleteTarget.id;
          setDeleteTarget(null);
          startTransition(async () => {
            await deleteLessonItemAction(id);
            setMsg({ type: "success", text: "تم حذف العنصر ✓" });
            await refreshItems();
          });
        }}
      />
    </>
  );
}
