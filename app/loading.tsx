import LinguaBrandMotion from "@/components/LinguaBrandMotion";

export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090A0F] p-6">
      <LinguaBrandMotion variant="loader" label="جاري تحميل لوحة التحكم..." />
    </div>
  );
}
