"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Pencil,
  Pin,
  Plus,
  Power,
  Share2,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import SlideOverDrawer from "@/app/components/SlideOverDrawer";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import MediaUploadField from "@/app/MediaUploadField";
import { formatCairoDateTime, utcIsoToCairoLocalInput } from "@/lib/datetime";
import {
  deletePlatformEventAction,
  moveEventAction,
  toggleEventFlagAction,
  upsertPlatformEventAction,
  type PlatformEventType,
} from "./actions";

const input =
  "w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25";

export type EventRegistrant = {
  user_id: string;
  full_name: string;
  student_code: string | null;
  created_at: string;
};

export type PlatformEventItem = {
  id: string;
  teacher_id: string | null;
  course_id: string | null;
  course_title: string | null;
  title: string;
  description: string;
  event_type: PlatformEventType;
  cover_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  action_url: string | null;
  action_label: string | null;
  is_pinned: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  registrants: EventRegistrant[];
};

export type EventCourseOption = { id: string; title: string };

const EVENT_TYPE_META: Record<
  PlatformEventType,
  { label: string; cls: string }
> = {
  live_revision: {
    label: "مراجعة لايف",
    cls: "bg-[#F43F5E]/20 text-[#F43F5E]",
  },
  weekly_challenge: {
    label: "تحدي أسبوعي",
    cls: "bg-amber-500/20 text-amber-300",
  },
  contest: {
    label: "مسابقة",
    cls: "bg-indigo-500/20 text-indigo-300",
  },
  announcement: {
    label: "إعلان هام",
    cls: "bg-sky-500/20 text-sky-300",
  },
  workshop: {
    label: "ورشة عمل",
    cls: "bg-emerald-500/20 text-emerald-300",
  },
};

export default function EventsManagerClient({
  events,
  courses,
}: {
  events: PlatformEventItem[];
  courses: EventCourseOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState<"all" | PlatformEventType>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<PlatformEventItem | null>(
    null
  );
  const [expandedRegistrantsId, setExpandedRegistrantsId] = useState<
    string | null
  >(null);
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventType, setEventType] =
    useState<PlatformEventType>("live_revision");
  const [courseId, setCourseId] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [startsAtLocal, setStartsAtLocal] = useState("");
  const [endsAtLocal, setEndsAtLocal] = useState("");
  const [actionUrl, setActionUrl] = useState("");
  const [actionLabel, setActionLabel] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const filtered = useMemo(
    () =>
      filter === "all"
        ? events
        : events.filter((e) => e.event_type === filter),
    [events, filter]
  );

  function openNewDrawer() {
    setEditId(undefined);
    setTitle("");
    setDescription("");
    setEventType("live_revision");
    setCourseId("");
    setCoverUrl("");
    setStartsAtLocal("");
    setEndsAtLocal("");
    setActionUrl("");
    setActionLabel("");
    setIsPinned(false);
    setIsActive(true);
    setDrawerOpen(true);
  }

  function openEditDrawer(ev: PlatformEventItem) {
    setEditId(ev.id);
    setTitle(ev.title);
    setDescription(ev.description);
    setEventType(ev.event_type);
    setCourseId(ev.course_id ?? "");
    setCoverUrl(ev.cover_url ?? "");
    setStartsAtLocal(utcIsoToCairoLocalInput(ev.starts_at));
    setEndsAtLocal(utcIsoToCairoLocalInput(ev.ends_at));
    setActionUrl(ev.action_url ?? "");
    setActionLabel(ev.action_label ?? "");
    setIsPinned(ev.is_pinned);
    setIsActive(ev.is_active);
    setDrawerOpen(true);
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const submittedCover = String(fd.get("cover_url") ?? coverUrl).trim() || null;

    setMsg(null);
    startTransition(async () => {
      const res = await upsertPlatformEventAction({
        id: editId,
        title,
        description,
        event_type: eventType,
        course_id: courseId || null,
        cover_url: submittedCover,
        starts_at_local: startsAtLocal || null,
        ends_at_local: endsAtLocal || null,
        action_url: actionUrl || null,
        action_label: actionLabel || null,
        is_pinned: isPinned,
        is_active: isActive,
      });

      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر حفظ الفعالية." });
        return;
      }

      setDrawerOpen(false);
      setMsg({
        type: "success",
        text: editId ? "تم تحديث الفعالية بنجاح ✓" : "تم إنشاء الفعالية بنجاح ✓",
      });
      router.refresh();
    });
  }

  function handleCopyWhatsappInvite(ev: PlatformEventItem) {
    const base = (
      process.env.NEXT_PUBLIC_STUDENT_APP_URL || "https://lingua-edu.vercel.app"
    ).replace(/\/+$/, "");
    const inviteText = [
      `🔥 *${ev.title}* (${EVENT_TYPE_META[ev.event_type].label})`,
      ev.description,
      ev.starts_at ? `🗓 الموعد: ${formatCairoDateTime(ev.starts_at)}` : "",
      `🔗 سجّل الآن على منصة Lingua: ${ev.action_url || `${base}/events`}`,
    ]
      .filter(Boolean)
      .join("\n");

    navigator.clipboard?.writeText(inviteText).then(() => {
      setMsg({
        type: "success",
        text: "تم نسخ رسالة دعوة واتساب للفعالية بنجاح ✓",
      });
    });
  }

  return (
    <div className="space-y-6 text-white">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-4 backdrop-blur-xl">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              filter === "all"
                ? "bg-[#F43F5E] text-white"
                : "border border-white/[0.08] bg-[#090A0F]/80 text-slate-300 hover:text-white"
            }`}
          >
            الكل ({events.length})
          </button>
          {(Object.keys(EVENT_TYPE_META) as PlatformEventType[]).map((t) => {
            const count = events.filter((e) => e.event_type === t).length;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setFilter(t)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  filter === t
                    ? "bg-[#F43F5E] text-white"
                    : "border border-white/[0.08] bg-[#090A0F]/80 text-slate-300 hover:text-white"
                }`}
              >
                {EVENT_TYPE_META[t].label} ({count})
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={openNewDrawer}
          className="flex items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-[#F43F5E]/20 transition hover:bg-[#E11D48] active:scale-95"
        >
          <Plus className="h-4 w-4" />
          إضافة فعالية / تحدي
        </button>
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
            msg.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/15 text-rose-300"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Events Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#11131C]/60 py-14 text-center">
          <Trophy className="mx-auto h-8 w-8 text-[#F43F5E]/60" />
          <p className="mt-2 text-sm font-bold text-white">
            لا توجد فعاليات في هذا التصنيف حالياً
          </p>
          <p className="mt-1 text-xs text-slate-400">
            أضف مراجعة لايف أو تحدي أسبوعي أو مسابقة لرفع تفاعل طلاب الثانوية.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filtered.map((ev, idx) => {
            const meta = EVENT_TYPE_META[ev.event_type];
            const showRegs = expandedRegistrantsId === ev.id;
            return (
              <div
                key={ev.id}
                className="flex flex-col justify-between space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-5 backdrop-blur-xl"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${meta.cls}`}
                      >
                        {meta.label}
                      </span>
                      {ev.is_pinned && (
                        <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          مثبّت
                        </span>
                      )}
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          ev.is_active
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-white/10 text-slate-400"
                        }`}
                      >
                        {ev.is_active ? "نشط" : "موقوف"}
                      </span>
                      {ev.course_title && (
                        <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-300">
                          {ev.course_title}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="تحريك لأعلى"
                        disabled={idx === 0 || isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await moveEventAction(ev.id, "up");
                            router.refresh();
                          })
                        }
                        className="rounded-lg border border-white/[0.08] bg-[#090A0F] p-1.5 text-slate-300 hover:bg-white/10 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="تحريك لأسفل"
                        disabled={idx === filtered.length - 1 || isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await moveEventAction(ev.id, "down");
                            router.refresh();
                          })
                        }
                        className="rounded-lg border border-white/[0.08] bg-[#090A0F] p-1.5 text-slate-300 hover:bg-white/10 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-white">
                      {ev.title}
                    </h3>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-300">
                      {ev.description}
                    </p>
                  </div>

                  {(ev.starts_at || ev.ends_at) && (
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-[#F43F5E]" />
                        {ev.starts_at
                          ? `يبدأ: ${formatCairoDateTime(ev.starts_at)}`
                          : ""}
                      </span>
                      {ev.ends_at && (
                        <span>ينتهي: {formatCairoDateTime(ev.ends_at)}</span>
                      )}
                    </div>
                  )}

                  {/* Registrants accordion */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#090A0F]/80 p-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedRegistrantsId(showRegs ? null : ev.id)
                      }
                      className="flex w-full items-center justify-between text-xs font-bold text-slate-200"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-emerald-400" />
                        الطلاب المسجّلون ({ev.registrants.length})
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {showRegs ? "إخفاء ▲" : "عرض القائمة ▼"}
                      </span>
                    </button>

                    {showRegs && (
                      <div className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto border-t border-white/[0.08] pt-2">
                        {ev.registrants.length === 0 ? (
                          <p className="text-[11px] text-slate-500">
                            لا يوجد طلاب مسجلون بعد.
                          </p>
                        ) : (
                          ev.registrants.map((r) => (
                            <div
                              key={r.user_id}
                              className="flex items-center justify-between text-[11px]"
                            >
                              <span className="font-semibold text-white">
                                {r.full_name}
                                {r.student_code ? ` (${r.student_code})` : ""}
                              </span>
                              <span className="text-slate-500">
                                {formatCairoDateTime(r.created_at)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                  <button
                    type="button"
                    onClick={() => handleCopyWhatsappInvite(ev)}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    نسخ دعوة واتساب
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await toggleEventFlagAction({
                            id: ev.id,
                            field: "is_pinned",
                            value: !ev.is_pinned,
                          });
                          router.refresh();
                        })
                      }
                      className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                        ev.is_pinned
                          ? "bg-amber-500/20 text-amber-300"
                          : "border border-white/[0.08] bg-[#090A0F] text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                      {ev.is_pinned ? "مثبّت" : "تثبيت"}
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await toggleEventFlagAction({
                            id: ev.id,
                            field: "is_active",
                            value: !ev.is_active,
                          });
                          router.refresh();
                        })
                      }
                      className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                        ev.is_active
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-white/10 text-slate-400"
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {ev.is_active ? "إيقاف" : "تفعيل"}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditDrawer(ev)}
                      className="flex items-center gap-1 rounded-lg bg-[#F43F5E]/15 px-2.5 py-1.5 text-xs font-bold text-[#F43F5E] hover:bg-[#F43F5E]/25"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      تعديل
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ev)}
                      className="flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/25"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Event Drawer */}
      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editId ? "تعديل الفعالية / التحدي" : "إضافة فعالية / تحدي جديد"}
        subtitle="ستظهر الفعاليات النشطة مباشرة للطلاب مع إمكانية التسجيل"
        widthClass="max-w-xl"
      >
        <form key={editId ?? "new"} onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                نوع الفعالية
              </label>
              <select
                value={eventType}
                onChange={(e) =>
                  setEventType(e.target.value as PlatformEventType)
                }
                className={input}
              >
                {(Object.keys(EVENT_TYPE_META) as PlatformEventType[]).map(
                  (k) => (
                    <option key={k} value={k}>
                      {EVENT_TYPE_META[k].label}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                الكورس المرتبط (اختياري)
              </label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className={input}
              >
                <option value="">فعالية عامة لكل الطلاب</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              عنوان الفعالية
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: مراجعة ليلة الامتحان — فيزياء تالتة ثانوي"
              className={input}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              التفاصيل والوصف
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اكتب تفاصيل الفعالية، الجوائز، أو محاور المراجعة..."
              className={input}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                تبدأ في (توقيت القاهرة)
              </label>
              <input
                type="datetime-local"
                dir="ltr"
                value={startsAtLocal}
                onChange={(e) => setStartsAtLocal(e.target.value)}
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                تنتهي في (توقيت القاهرة)
              </label>
              <input
                type="datetime-local"
                dir="ltr"
                value={endsAtLocal}
                onChange={(e) => setEndsAtLocal(e.target.value)}
                className={input}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                رابط خارجي / بث مباشر (اختياري)
              </label>
              <input
                dir="ltr"
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
                placeholder="https://..."
                className={input}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                نص زر الإجراء (اختياري)
              </label>
              <input
                value={actionLabel}
                onChange={(e) => setActionLabel(e.target.value)}
                placeholder="مثلاً: انضم للبث الآن"
                className={input}
              />
            </div>
          </div>

          <MediaUploadField
            name="cover_url"
            defaultValue={coverUrl}
            bucket="course-covers"
            folder="events"
            placeholder="رابط صورة غلاف للفعالية (اختياري)"
            label="أو ارفع صورة غلاف من الجهاز:"
          />

          <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-200">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="h-4 w-4 accent-[#F43F5E]"
              />
              تثبيت في الأعلى
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#F43F5E]"
              />
              فعالية نشطة وظاهرة للطلاب
            </label>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-xl bg-[#F43F5E] py-2.5 text-xs font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-50"
          >
            {isPending
              ? "جاري الحفظ..."
              : editId
              ? "حفظ التعديلات"
              : "إنشاء الفعالية"}
          </button>
        </form>
      </SlideOverDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف الفعالية"
        message={`هل أنت متأكد من حذف فعالية "${deleteTarget?.title ?? ""}" وجميع تسجيلات الطلاب المرتبطة بها؟`}
        confirmLabel="حذف الفعالية"
        loading={isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const id = deleteTarget.id;
          setDeleteTarget(null);
          startTransition(async () => {
            const res = await deletePlatformEventAction(id);
            if (res.ok) {
              setMsg({ type: "success", text: "تم حذف الفعالية بنجاح ✓" });
              router.refresh();
            } else {
              setMsg({ type: "error", text: res.error ?? "تعذر الحذف." });
            }
          });
        }}
      />
    </div>
  );
}
