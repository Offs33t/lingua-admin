"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  MessageSquare,
  Pin,
  Send,
  Trash2,
} from "lucide-react";
import MathText from "@/app/components/MathText";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import { formatCairoDateTime } from "@/lib/datetime";
import {
  deleteForumPostAction,
  deleteForumReplyAction,
  replyToForumPostAction,
  toggleForumPostPinAction,
  toggleForumPostResolvedAction,
  toggleForumReplyAcceptedAction,
} from "./actions";

const input =
  "w-full rounded-xl border border-white/[0.08] bg-[#090A0F] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/25";

export type ForumReplyItem = {
  id: string;
  post_id: string;
  user_id: string;
  author_name: string;
  author_role: string;
  body: string;
  is_accepted: boolean;
  created_at: string;
};

export type ForumPostItem = {
  id: string;
  teacher_id: string | null;
  course_id: string | null;
  course_title: string | null;
  user_id: string;
  author_name: string;
  author_code: string | null;
  title: string;
  body: string;
  is_pinned: boolean;
  is_resolved: boolean;
  created_at: string;
  replies: ForumReplyItem[];
};

type FilterKey = "unanswered" | "pinned" | "resolved" | "all";

function hasTeacherReply(post: ForumPostItem): boolean {
  return post.replies.some(
    (r) => r.author_role === "teacher" || r.author_role === "admin"
  );
}

export default function CommunityModerationClient({
  posts,
}: {
  posts: ForumPostItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState<FilterKey>("unanswered");
  const [search, setSearch] = useState("");
  const [selectedPostId, setSelectedPostId] = useState<string>(
    posts[0]?.id ?? ""
  );
  const [replyBody, setReplyBody] = useState("");
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: "post"; post: ForumPostItem }
    | { kind: "reply"; replyId: string }
    | null
  >(null);

  const counts = useMemo(
    () => ({
      unanswered: posts.filter((p) => !p.is_resolved && !hasTeacherReply(p))
        .length,
      pinned: posts.filter((p) => p.is_pinned).length,
      resolved: posts.filter((p) => p.is_resolved).length,
      all: posts.length,
    }),
    [posts]
  );

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (filter === "unanswered" && (p.is_resolved || hasTeacherReply(p))) {
        return false;
      }
      if (filter === "pinned" && !p.is_pinned) return false;
      if (filter === "resolved" && !p.is_resolved) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.author_name.toLowerCase().includes(q) ||
        (p.course_title ?? "").toLowerCase().includes(q)
      );
    });
  }, [posts, filter, search]);

  const activePost = useMemo(() => {
    return (
      filteredPosts.find((p) => p.id === selectedPostId) ??
      filteredPosts[0] ??
      null
    );
  }, [filteredPosts, selectedPostId]);

  function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activePost || !replyBody.trim()) return;
    setMsg(null);
    startTransition(async () => {
      const res = await replyToForumPostAction({
        post_id: activePost.id,
        body: replyBody,
      });
      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر إرسال الرد." });
        return;
      }
      setReplyBody("");
      setMsg({
        type: "success",
        text: "تم إرسال الرد وإشعار الطالب تلقائياً ✓",
      });
      router.refresh();
    });
  }

  function handleTogglePin(post: ForumPostItem) {
    setMsg(null);
    startTransition(async () => {
      const res = await toggleForumPostPinAction({
        post_id: post.id,
        value: !post.is_pinned,
      });
      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر تحديث التثبيت." });
        return;
      }
      setMsg({
        type: "success",
        text: post.is_pinned ? "تم إلغاء تثبيت المنشور ✓" : "تم تثبيت المنشور ✓",
      });
      router.refresh();
    });
  }

  function handleToggleResolved(post: ForumPostItem) {
    setMsg(null);
    startTransition(async () => {
      const res = await toggleForumPostResolvedAction({
        post_id: post.id,
        value: !post.is_resolved,
      });
      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر تحديث الحالة." });
        return;
      }
      setMsg({
        type: "success",
        text: post.is_resolved
          ? "تمت إعادة فتح السؤال ✓"
          : "تم تعليم السؤال كمحلول ✓",
      });
      router.refresh();
    });
  }

  function handleToggleAccepted(reply: ForumReplyItem) {
    setMsg(null);
    startTransition(async () => {
      const res = await toggleForumReplyAcceptedAction({
        reply_id: reply.id,
        value: !reply.is_accepted,
      });
      if (!res.ok) {
        setMsg({ type: "error", text: res.error ?? "تعذر اعتماد الإجابة." });
        return;
      }
      setMsg({
        type: "success",
        text: reply.is_accepted
          ? "تم إلغاء اعتماد الإجابة ✓"
          : "تم اعتماد الإجابة بنجاح ✓",
      });
      router.refresh();
    });
  }

  function handleDeletePost(post: ForumPostItem) {
    setConfirmDelete({ kind: "post", post });
  }

  function handleDeleteReply(replyId: string) {
    setConfirmDelete({ kind: "reply", replyId });
  }

  function executeConfirmDelete() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    setMsg(null);
    startTransition(async () => {
      if (target.kind === "post") {
        const res = await deleteForumPostAction(target.post.id);
        if (!res.ok) {
          setMsg({ type: "error", text: res.error ?? "تعذر حذف المنشور." });
          return;
        }
        setMsg({ type: "success", text: "تم حذف المنشور بنجاح ✓" });
      } else {
        const res = await deleteForumReplyAction(target.replyId);
        if (!res.ok) {
          setMsg({ type: "error", text: res.error ?? "تعذر حذف الرد." });
          return;
        }
        setMsg({ type: "success", text: "تم حذف الرد بنجاح ✓" });
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-5 text-white">
      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-4 backdrop-blur-xl">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "unanswered", label: `بانتظار رد المدرس (${counts.unanswered})` },
              { key: "pinned", label: `المثبّتة (${counts.pinned})` },
              { key: "resolved", label: `المحلولة (${counts.resolved})` },
              { key: "all", label: `الكل (${counts.all})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                filter === tab.key
                  ? "bg-[#F43F5E] text-white shadow-sm shadow-[#F43F5E]/30"
                  : "border border-white/[0.08] bg-[#090A0F]/80 text-slate-300 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث في الأسئلة أو اسم الطالب أو الكورس..."
          className={`${input} max-w-xs`}
        />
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

      {/* Split-Pane Moderation View */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Posts List */}
        <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-4 backdrop-blur-xl lg:col-span-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <MessageSquare className="h-4 w-4 text-[#F43F5E]" />
              أسئلة الطلاب ({filteredPosts.length})
            </h2>
          </div>

          {filteredPosts.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">
              لا توجد منشورات في هذا التصنيف حالياً.
            </p>
          ) : (
            <div className="max-h-[70vh] space-y-2.5 overflow-y-auto pe-1">
              {filteredPosts.map((p) => {
                const selected = activePost?.id === p.id;
                const answered = hasTeacherReply(p);
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPostId(p.id)}
                    className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                      selected
                        ? "border-[#F43F5E]/60 bg-[#F43F5E]/[0.08]"
                        : "border-white/[0.08] bg-[#090A0F]/75 hover:border-white/20"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {p.is_pinned && (
                        <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          مثبّت
                        </span>
                      )}
                      {p.is_resolved ? (
                        <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          محلول ✓
                        </span>
                      ) : !answered ? (
                        <span className="rounded-md bg-[#F43F5E]/20 px-2 py-0.5 text-[10px] font-bold text-[#F43F5E]">
                          بانتظار ردك
                        </span>
                      ) : null}
                      {p.course_title && (
                        <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                          {p.course_title}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 line-clamp-1 text-sm font-bold text-white">
                      {p.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {p.body}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {p.author_name} · {p.replies.length} رد
                      </span>
                      <span>{formatCairoDateTime(p.created_at)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Post Details & Replies */}
        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#11131C]/90 p-5 backdrop-blur-xl lg:col-span-7">
          {!activePost ? (
            <div className="py-16 text-center text-xs text-slate-400">
              اختر سؤالاً من القائمة لعرض تفاصيله والرد عليه.
            </div>
          ) : (
            <>
              {/* Post Header & Moderation Actions */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-bold text-white">
                    {activePost.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    بواسطة <b className="text-slate-200">{activePost.author_name}</b>
                    {activePost.author_code ? ` (${activePost.author_code})` : ""}
                    {activePost.course_title ? ` · ${activePost.course_title}` : ""}
                    {" · "}
                    {formatCairoDateTime(activePost.created_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleTogglePin(activePost)}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      activePost.is_pinned
                        ? "bg-amber-500/20 text-amber-300"
                        : "border border-white/[0.08] bg-[#090A0F] text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                    {activePost.is_pinned ? "إلغاء التثبيت" : "تثبيت"}
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleToggleResolved(activePost)}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      activePost.is_resolved
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "border border-white/[0.08] bg-[#090A0F] text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {activePost.is_resolved ? "محلول ✓" : "تعليم كمحلول"}
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDeletePost(activePost)}
                    className="flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </button>
                </div>
              </div>

              {/* Post Body */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#090A0F]/80 p-4 text-sm leading-relaxed text-slate-100">
                <MathText text={activePost.body} />
              </div>

              {/* Replies Thread */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-slate-300">
                  الردود ({activePost.replies.length})
                </p>

                {activePost.replies.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    لا توجد ردود بعد — كن أول من يجيب على هذا السؤال.
                  </p>
                ) : (
                  <ul className="max-h-[34vh] space-y-2.5 overflow-y-auto pe-1">
                    {activePost.replies.map((r) => {
                      const isStaff =
                        r.author_role === "teacher" ||
                        r.author_role === "admin";
                      return (
                        <li
                          key={r.id}
                          className={`rounded-xl border p-3.5 text-xs ${
                            r.is_accepted
                              ? "border-emerald-500/40 bg-emerald-500/[0.07]"
                              : isStaff
                              ? "border-[#F43F5E]/30 bg-[#F43F5E]/[0.05]"
                              : "border-white/[0.08] bg-[#090A0F]/70"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-white">
                                {r.author_name}
                              </span>
                              {isStaff && (
                                <span className="rounded-md bg-[#F43F5E]/20 px-2 py-0.5 text-[10px] font-bold text-[#F43F5E]">
                                  المدرس
                                </span>
                              )}
                              {r.is_accepted && (
                                <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                  إجابة معتمدة ✓
                                </span>
                              )}
                              <span className="text-[10px] text-slate-500">
                                {formatCairoDateTime(r.created_at)}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleToggleAccepted(r)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                                  r.is_accepted
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : "bg-white/[0.06] text-slate-300 hover:bg-white/10"
                                }`}
                              >
                                {r.is_accepted ? "إلغاء الاعتماد" : "اعتماد كإجابة ✓"}
                              </button>
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleDeleteReply(r.id)}
                                className="rounded-lg bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25"
                              >
                                حذف
                              </button>
                            </div>
                          </div>

                          <div className="mt-2 text-sm leading-relaxed text-slate-100">
                            <MathText text={r.body} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Teacher Reply Form with Live MathText Preview */}
              <form
                onSubmit={handleSendReply}
                className="space-y-3 border-t border-white/[0.08] pt-4"
              >
                <label className="block text-xs font-bold text-slate-300">
                  ردّ المدرس المباشر (يدعم معادلات KaTeX و mhchem مثل{" "}
                  <code dir="ltr">$\ce&#123;H2O&#125;$</code>)
                </label>
                <textarea
                  rows={4}
                  required
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="اكتب ردك التفصيلي للطالب هنا..."
                  className={input}
                />

                {replyBody.trim() && (
                  <div className="rounded-xl border border-indigo-500/30 bg-[#090A0F] p-3">
                    <p className="mb-1 text-[11px] font-bold text-indigo-300">
                      معاينة حية للمعادلات (MathText):
                    </p>
                    <div className="text-sm text-white">
                      <MathText text={replyBody} />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    سيصل إشعار فوري لصاحب السؤال بعنوان «ردّ المدرس على سؤالك ✓».
                  </span>
                  <button
                    type="submit"
                    disabled={isPending || !replyBody.trim()}
                    className="flex items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {isPending ? "جاري الإرسال..." : "إرسال الرد"}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={confirmDelete?.kind === "post" ? "حذف المنشور" : "حذف الرد"}
        message={
          confirmDelete?.kind === "post"
            ? `هل تريد حذف منشور "${confirmDelete.post.title}" وجميع ردوده؟`
            : "هل تريد حذف هذا الرد المخالف؟"
        }
        confirmLabel="تأكيد الحذف"
        loading={isPending}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={executeConfirmDelete}
      />
    </div>
  );
}
