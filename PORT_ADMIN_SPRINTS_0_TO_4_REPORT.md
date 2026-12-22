# تقرير إنجاز نقل شاشات المدرس والأدمن (Sprints 0 → 4) إلى `lingua-admin`

- **الفرع:** `feat/port-admin-sprints-0-to-4` (منبثق من `origin/main` بدون أي تعديل على `main`)
- **قاعدة البيانات:** لم يتم تشغيل أو تعديل أي SQL Migration (جميع الـ 5 Migrations الحية على Supabase مُعتمدة كما هي).
- **نتائج الفحص:**
  - `npx tsc --noEmit` → **ناجح (0 أخطاء)**
  - `npm run lint` → **ناجح (0 أخطاء)**
  - `npm run build` → **ناجح (Next.js 16.4.6 + Turbopack + `cacheComponents: true`)**

---

## ملخص ما تم تنفيذه

### 1) Sprint 0 — الأمان وطبقة المصادقة والتحقق
- تحديث `proxy.ts` لاستخدام `supabase.auth.getClaims()` لتحديث الكوكيز والتحقق الخفيف في طبقة الـ Proxy.
- إنشاء `lib/auth/dal.ts` (`getStaffSession`, `requireTeacher`, `requireAdmin`) بالاعتماد على `supabase.auth.getUser()` وفحص `profiles.role`، وربطه بجميع الصفحات والـ Server Actions والـ Route Handlers.
- إنشاء `lib/validation.ts` بمخططات Zod متطابقة تماماً مع قيود `CHECK` في قاعدة البيانات الحية، بما يشمل:
  - `video_provider`: `'direct' | 'bunny' | 'youtube_free'` فقط (`lessons_video_provider_check`).
  - `quiz_type`: `'lesson_quiz' | 'comprehensive_exam' | 'homework_mcq'` فقط (`lesson_quizzes_quiz_type_check`).
- إنشاء `lib/datetime.ts` للتحويل الدقيق بين توقيت القاهرة المحلي (`Africa/Cairo`) و UTC ISO.
- إنشاء `lib/upload-validation.ts` وترقية `app/MediaUploadField.tsx` لتطبيق MIME Allowlist + فحص الامتداد وحجم الملف.
- تحديث `.env.example` بمتغيرات Bunny Stream (`BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_API_KEY`).

### 2) التصفح والهوية البصرية
- إنشاء `app/components/AdminHeader.tsx` لتوحيد التنقل بين:
  - `/` (لوحة التحكم)
  - `/quizzes` (الامتحانات وبنك الأسئلة وتصحيح المقالي)
  - `/homework` (مراجعة الواجبات)

### 3) Sprint 1 — إعدادات المنصة (`PlatformSettingsForm`)
- إضافة `app/PlatformSettingsForm.tsx` و `updatePlatformSettingsAction` (للأدمن فقط) لتعديل جدول `platform_settings` (`id = 1`): اسم المنصة، فودافون كاش، إنستاباي، واتساب الدعم، سقف الأجهزة الافتراضي، عدد مشاهدات المحاضرة، وصلاحية المحاضرة الافتراضية.

### 4) Sprint 2 — أمان الطلاب والأجهزة وتمديد المشاهدات والفتح الاستثنائي (`StudentSecurityPanel`)
- إضافة `app/StudentSecurityPanel.tsx` و `app/student-security-actions.ts`:
  - بحث عن الطلاب عبر `rpc("teacher_search_students")`.
  - إزالة جهاز عبر `rpc("teacher_revoke_device")` وتصفير الأجهزة عبر `rpc("teacher_reset_user_devices")`.
  - تعديل سقف الأجهزة (1–5) وحظر/فك حظر الحساب عبر `rpc("teacher_update_student_security")`.
  - منح مشاهدات إضافية أو تمديد أيام لمحاضرة عبر `rpc("teacher_grant_lesson_extension")`.
  - الفتح الاستثنائي لمحاضرة وإلغاؤه عبر `rpc("teacher_toggle_lesson_override")`.

### 5) Sprint 3 — ترقية الكورسات والمحاضرات + رفع Bunny Stream عبر TUS
- ترقية الكورس (`app/page.tsx`, `app/EditToggle.tsx`, `app/actions.ts`): خيار المسار الإلزامي `enforce_sequential_gating`.
- ترقية المحاضرة: `video_provider` (`direct` / `bunny` / `youtube_free`)، `bunny_video_id`، `duration_seconds`، `max_views`، `validity_days`، جدولة النشر `publish_at` (توقيت القاهرة → UTC ISO)، `min_watch_percent_to_unlock_next`، `required_quiz_id`، و `require_homework_submission`.
- إضافة Route Handler `app/api/teacher/bunny-upload/route.ts` ومكوّن `app/BunnyUploadField.tsx` للرفع المباشر عبر TUS (`tus-js-client`) مع توقيع SHA-256 على السيرفر.

### 6) Sprint 4A — منشئ الامتحانات وبنك الأسئلة وتصحيح المقالي (`/quizzes`)
- تثبيت `katex` و `@types/katex` وإضافة `types/katex-contrib.d.ts` (`declare module "katex/contrib/mhchem";`).
- إنشاء `app/components/MathText.tsx` مع دعم معادلات الرياضيات (`$...$`, `$$...$$`) ومعادلات الكيمياء (`\ce{...}` عبر `katex/contrib/mhchem`) بإعدادات `trust: false` و `throwOnError: false`.
- إنشاء `/quizzes` (`app/quizzes/page.tsx`, `app/quizzes/QuizzesManager.tsx`, `app/quizzes/actions.ts`):
  - إدارة الامتحانات (`lesson_quiz` / `comprehensive_exam` / `homework_mcq`).
  - بنك الأسئلة (`mcq` / `true_false` / `essay`) بمعاينة KaTeX حية.
  - الاستيراد الجماعي JSON و CSV مع التحقق عبر Zod.
  - تصحيح المقالي عبر `rpc("teacher_grade_essay_attempt")`.
  - تصدير النتائج CSV بترميز UTF-8 BOM مع حماية ضد Formula Injection.

### 7) Sprint 4B — مراجعة الواجبات (`/homework`)
- إنشاء `/homework` (`app/homework/page.tsx`, `app/homework/HomeworkReviewPanel.tsx`, `app/homework/actions.ts`):
  - عرض `homework_submissions` مع فلتر الحالة (`submitted` / `approved` / `needs_revision`).
  - فتح ملف الحل عبر Signed URL قصير الصلاحية (`300s`) من حاوية `student-homework-submissions` بعد التحقق بـ `requireTeacher()`.
  - اعتماد القبول أو طلب التعديل مع الدرجة والملاحظة عبر `rpc("teacher_review_homework")`.

### الحفاظ على الميزات القائمة (100%)
- إدارة المدرسين ونسب العمولة والأدوار Admin/Teacher (`AdminTeachersPanel`)
- تقسيم الأرباح وطلبات السحب والملف التعريفي للمدرس (`TeacherEarningsPanel`)
- طلبات الدفع وشحن المحفظة (`PaymentRequests`, `SubscriptionsPanel`, `TopUpWalletForm`)
- تجميع الوحدات (`unit_title`) وترتيب ونشر الكورسات والمحاضرات
