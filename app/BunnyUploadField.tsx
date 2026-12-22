"use client";

import { useRef, useState } from "react";
import * as tus from "tus-js-client";
import { validateUploadFile } from "@/lib/upload-validation";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#121520] px-3 py-2 text-sm text-white placeholder:text-gray-400 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

export default function BunnyUploadField({
  name = "bunny_video_id",
  defaultValue,
  titleHint,
  onUploaded,
}: {
  name?: string;
  defaultValue?: string | null;
  titleHint?: string;
  onUploaded?: (videoId: string) => void;
}) {
  const [videoId, setVideoId] = useState(defaultValue ?? "");
  const [progress, setProgress] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const uploadRef = useRef<tus.Upload | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setMsg(null);
    const check = validateUploadFile(file, "bunny-video");
    if (!check.ok) {
      setMsg({ type: "error", text: check.error });
      e.target.value = "";
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const initRes = await fetch("/api/teacher/bunny-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title:
            titleHint?.trim() ||
            file.name.replace(/\.[^.]+$/, "") ||
            "Lingua Lesson Video",
        }),
      });

      const initData = (await initRes.json()) as {
        ok?: boolean;
        error?: string;
        videoId?: string;
        libraryId?: string;
        expirationTime?: number;
        signature?: string;
      };

      if (
        !initRes.ok ||
        !initData.ok ||
        !initData.videoId ||
        !initData.libraryId ||
        !initData.signature ||
        !initData.expirationTime
      ) {
        setMsg({
          type: "error",
          text: initData.error ?? "تعذر تهيئة الرفع على Bunny Stream.",
        });
        setUploading(false);
        setProgress(null);
        return;
      }

      const targetVideoId = initData.videoId;

      const upload = new tus.Upload(file, {
        endpoint: "https://video.bunnycdn.com/tusupload",
        retryDelays: [0, 3000, 5000, 10000],
        headers: {
          AuthorizationSignature: initData.signature,
          AuthorizationExpire: String(initData.expirationTime),
          VideoId: targetVideoId,
          LibraryId: initData.libraryId,
        },
        metadata: {
          filetype: file.type,
          title: titleHint?.trim() || file.name,
        },
        onError(error) {
          setMsg({
            type: "error",
            text: `تعذر رفع الفيديو: ${error.message || "خطأ غير معروف"}`,
          });
          setUploading(false);
          uploadRef.current = null;
        },
        onProgress(bytesUploaded, bytesTotal) {
          if (bytesTotal > 0) {
            setProgress(Math.round((bytesUploaded / bytesTotal) * 100));
          }
        },
        onSuccess() {
          setVideoId(targetVideoId);
          setProgress(100);
          setUploading(false);
          uploadRef.current = null;
          setMsg({
            type: "success",
            text: `تم رفع الفيديو على Bunny Stream بنجاح ✓ (${targetVideoId})`,
          });
          onUploaded?.(targetVideoId);
        },
      });

      uploadRef.current = upload;
      upload.start();
    } catch {
      setMsg({ type: "error", text: "حدث خطأ غير متوقع أثناء رفع الفيديو." });
      setUploading(false);
      setProgress(null);
    }
  }

  function handleCancel() {
    uploadRef.current?.abort();
    uploadRef.current = null;
    setUploading(false);
    setProgress(null);
    setMsg({ type: "error", text: "تم إلغاء الرفع." });
  }

  return (
    <div className="space-y-2">
      <input
        type="text"
        name={name}
        value={videoId}
        onChange={(e) => setVideoId(e.target.value)}
        dir="ltr"
        placeholder="Bunny Video ID (GUID) — يُملأ تلقائياً بعد الرفع"
        className={fieldClass}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex flex-1 flex-col gap-1 text-xs font-semibold text-gray-300">
          <span>
            {uploading
              ? `جاري الرفع عبر TUS (${progress ?? 0}%)...`
              : "أو ارفع فيديو مباشرة إلى Bunny Stream (TUS):"}
          </span>
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/x-matroska"
            disabled={uploading}
            onChange={handleFileChange}
            className="w-full rounded-xl border border-white/10 bg-[#121520] px-3 py-1.5 text-xs text-gray-200 file:me-3 file:rounded-lg file:border-0 file:bg-indigo-500 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white"
          />
        </label>
        {uploading && (
          <button
            type="button"
            onClick={handleCancel}
            className="self-end rounded-full bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/30"
          >
            إلغاء الرفع
          </button>
        )}
      </div>

      {progress !== null && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-indigo-400 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {msg && (
        <p
          className={`text-xs font-semibold ${
            msg.type === "error" ? "text-rose-400" : "text-emerald-300"
          }`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
