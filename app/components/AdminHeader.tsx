import Link from "next/link";
import { MessageSquare } from "lucide-react";
import LogoutButton from "@/app/LogoutButton";

const NAV_ITEMS = [
  { href: "/", label: "لوحة التحكم", isCommunity: false },
  { href: "/quizzes", label: "الامتحانات وبنك الأسئلة", isCommunity: false },
  { href: "/homework", label: "مراجعة الواجبات", isCommunity: false },
  { href: "/community", label: "المنتدى", isCommunity: true },
] as const;

export default function AdminHeader({
  activePath,
}: {
  activePath: "/" | "/quizzes" | "/homework" | "/community";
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

        <nav className="flex flex-wrap items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#11131C]/90 p-1">
          {NAV_ITEMS.map((item) => {
            const active = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#F43F5E] text-white shadow-sm shadow-[#F43F5E]/30"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {item.isCommunity && <MessageSquare className="h-3.5 w-3.5" />}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <LogoutButton />
    </header>
  );
}
