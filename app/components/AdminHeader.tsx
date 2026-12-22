import Link from "next/link";
import LogoutButton from "@/app/LogoutButton";

const NAV_ITEMS = [
  { href: "/", label: "لوحة التحكم" },
  { href: "/quizzes", label: "الامتحانات وبنك الأسئلة" },
  { href: "/homework", label: "مراجعة الواجبات" },
] as const;

export default function AdminHeader({
  activePath,
}: {
  activePath: "/" | "/quizzes" | "/homework";
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/" className="flex items-center gap-3">
          <span className="font-display text-3xl font-semibold text-brand">
            Lingua
          </span>
          <span className="rounded-full bg-brand/15 px-4 py-1 text-sm font-semibold text-brand">
            لوحة الإدارة والمدرسين
          </span>
        </Link>

        <nav className="flex flex-wrap items-center gap-1.5 rounded-full border border-white/10 bg-[#161926]/90 p-1">
          {NAV_ITEMS.map((item) => {
            const active = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-brand text-white shadow-sm shadow-brand/30"
                    : "text-gray-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <LogoutButton />
    </header>
  );
}
