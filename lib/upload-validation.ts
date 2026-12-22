export type UploadBucketKind =
  | "course-covers"
  | "lesson-homework"
  | "bunny-video";

type BucketPolicy = {
  allowedMimes: ReadonlySet<string>;
  allowedExtensions: ReadonlySet<string>;
  maxBytes: number;
  label: string;
};

const POLICIES: Record<UploadBucketKind, BucketPolicy> = {
  "course-covers": {
    allowedMimes: new Set([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ]),
    allowedExtensions: new Set(["jpg", "jpeg", "png", "webp", "avif"]),
    maxBytes: 5 * 1024 * 1024, // 5 MB
    label: "صور الغلاف (JPG / PNG / WebP / AVIF حتى 5MB)",
  },
  "lesson-homework": {
    allowedMimes: new Set([
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ]),
    allowedExtensions: new Set(["pdf", "jpg", "jpeg", "png", "webp", "doc", "docx"]),
    maxBytes: 20 * 1024 * 1024, // 20 MB
    label: "ملفات الواجب (PDF / صور / Word حتى 20MB)",
  },
  "bunny-video": {
    allowedMimes: new Set([
      "video/mp4",
      "video/webm",
      "video/quicktime",
      "video/x-matroska",
    ]),
    allowedExtensions: new Set(["mp4", "webm", "mov", "mkv"]),
    maxBytes: 4 * 1024 * 1024 * 1024, // 4 GB
    label: "فيديو (MP4 / WebM / MOV / MKV)",
  },
};

export function validateUploadFile(
  file: File,
  kind: UploadBucketKind
): { ok: true; safeExt: string } | { ok: false; error: string } {
  const policy = POLICIES[kind];

  const rawName = file.name || "";
  const dotIdx = rawName.lastIndexOf(".");
  const ext = dotIdx > 0 ? rawName.slice(dotIdx + 1).toLowerCase() : "";
  const safeExt = ext.replace(/[^a-z0-9]/g, "");

  if (!safeExt || !policy.allowedExtensions.has(safeExt)) {
    return {
      ok: false,
      error: `امتداد الملف غير مسموح. المسموح: ${policy.label}`,
    };
  }

  const mime = (file.type || "").toLowerCase().trim();
  if (!mime || !policy.allowedMimes.has(mime)) {
    return {
      ok: false,
      error: `نوع الملف (${mime || "غير معروف"}) غير مسموح. المسموح: ${policy.label}`,
    };
  }

  if (file.size <= 0 || file.size > policy.maxBytes) {
    const maxMb = Math.round(policy.maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `حجم الملف يجب أن يكون أقل من ${maxMb} ميجابايت.`,
    };
  }

  return { ok: true, safeExt };
}
