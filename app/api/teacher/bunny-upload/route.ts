import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { requireTeacher } from "@/lib/auth/dal";
import { bunnyUploadInitSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    await requireTeacher();
  } catch {
    return NextResponse.json(
      { ok: false, error: "غير مصرّح — يلزم تسجيل الدخول كمدرس أو أدمن." },
      { status: 401 }
    );
  }

  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID?.trim();
  const apiKey = process.env.BUNNY_STREAM_API_KEY?.trim();

  if (!libraryId || !apiKey) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "إعدادات Bunny Stream غير مكتملة على الخادم (BUNNY_STREAM_LIBRARY_ID / BUNNY_STREAM_API_KEY).",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "بيانات الطلب غير صالحة." },
      { status: 400 }
    );
  }

  const parsed = bunnyUploadInitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "عنوان الفيديو غير صالح.",
      },
      { status: 400 }
    );
  }

  try {
    const createRes = await fetch(
      `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos`,
      {
        method: "POST",
        headers: {
          AccessKey: apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ title: parsed.data.title }),
      }
    );

    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => "");
      console.error("Bunny create video failed:", createRes.status, errText);
      return NextResponse.json(
        { ok: false, error: "تعذر إنشاء الفيديو على Bunny Stream." },
        { status: 502 }
      );
    }

    const created = (await createRes.json()) as { guid?: string };
    const videoId = created.guid;
    if (!videoId) {
      return NextResponse.json(
        { ok: false, error: "لم يُرجع Bunny Stream معرّف الفيديو." },
        { status: 502 }
      );
    }

    const expirationTime = Math.floor(Date.now() / 1000) + 3600;
    const signature = createHash("sha256")
      .update(`${libraryId}${apiKey}${expirationTime}${videoId}`)
      .digest("hex");

    return NextResponse.json({
      ok: true,
      videoId,
      libraryId,
      expirationTime,
      signature,
    });
  } catch (err) {
    console.error("bunny-upload route error:", err);
    return NextResponse.json(
      { ok: false, error: "حدث خطأ أثناء الاتصال بـ Bunny Stream." },
      { status: 500 }
    );
  }
}
