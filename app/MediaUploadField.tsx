"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { validateUploadFile } from "@/lib/upload-validation";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#121520] px-3 py-2 text-sm text-white placeholder:text-gray-400 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

export default function MediaUploadField({
  name,
  defaultValue,
  bucket,
  folder,
  placeholder,
  label,
  accept,
}: {
  name: string;
  defaultValue?: string | null;
  bucket: "course-covers" | "lesson-homework";
  folder: string;
  placeholder: string;
  label: string;
  accept?: string;
}) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const defaultAccept =
    bucket === "course-covers"
      ? "image/jpeg,image/png,image/webp,image/avif"
      : "application/pdf,image/jpeg,image/png,image/webp,.doc,.docx";

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setMsg(null);
    const check = validateUploadFile(file, bucket);
    if (!check.ok) {
      setMsg({ type: "error", text: check.error });
      e.target.value = "";
      return;
    }

    setUploading(true);

    try {
      const supabase = createClient();
      const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${check.safeExt}`;

      const { error } = await supabase.storage
        .from(bucket)
        .upload(path, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (error) {
        setMsg({ type: "error", text: `تعذر الرفع: ${error.message}` });
        return;
      }

      const { data } = supabase.storage.from(bucket).getPublicUrl(path);
      if (data.publicUrl) {
        setUrl(data.publicUrl);
        setMsg({ type: "success", text: "تم رفع الملف بنجاح ✓" });
      }
    } catch {
      setMsg({ type: "error", text: "حدث خطأ أثناء رفع الملف" });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <input
        type="text"
        name={name}
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        dir="ltr"
        placeholder={placeholder}
        className={fieldClass}
      />
      <label className="flex flex-col gap-1 text-xs font-semibold text-gray-300">
        <span>{uploading ? "جاري الرفع..." : label}</span>
        <input
          type="file"
          accept={accept ?? defaultAccept}
          disabled={uploading}
          onChange={handleFileChange}
          className="w-full rounded-xl border border-white/10 bg-[#121520] px-3 py-1.5 text-xs text-gray-200 file:me-3 file:rounded-lg file:border-0 file:bg-brand file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white"
        />
      </label>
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
