"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageSquare, Trophy } from "lucide-react";
import LogoutButton from "@/app/LogoutButton";

export type DashboardSection =
  | "overview"
  | "content"
  | "students"
  | "finance"
  | "settings";

type SidebarItem = {
  id: DashboardSection;
  label: string;
  icon: string;
  adminOnly?: boolean;
};

const DASHBOARD_ITEMS: SidebarItem[] = [
  { id: "overview", label: "نظرة عامة", icon: "◈" },
  { id: "content", label: "المحتوى والكورسات", icon: "◫" },
  { id: "students", label: "الطلاب والأمان", icon: "⛨" },
  { id: "finance", label: "المالية والمدرسين", icon: "◎" },
  { id: "settings", label: "الإعدادات", icon: "⚙", adminOnly: true },
];

const ROUTE_ITEMS = [
  { href: "/quizzes", label: "الامتحانات وبنك الأسئلة", icon: "✎" },
  { href: "/homework", label: "مراجعة الواجبات", icon: "☑" },
  { href: "/community", label: "المنتدى", icon: "community" },
  { href: "/events", label: "الفعاليات والتحديات", icon: "events" },
] as const;

export default function AdminShell({
  activeRoute,
  activeSection,
  onSelectSection,
  isAdmin,
  staffName,
  pageTitle,
  pageSubtitle,
  headerActions,
  children,
}: {
  activeRoute: "/" | "/quizzes" | "/homework" | "/community" | "/events";
  activeSection?: DashboardSection;
  onSelectSection?: (section: DashboardSection) => void;
  isAdmin: boolean;
  staffName: string;
  pageTitle: string;
  pageSubtitle?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleDashboardItems = DASHBOARD_ITEMS.filter(
    (item) => !item.adminOnly || isAdmin
  );

  const sidebarContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col">
        {/* Brand Header */}
        <div
          className={`flex border-b border-white/[0.08] ${
            isCompact
              ? "flex-col items-center gap-3 px-2 py-4"
              : "items-center justify-between gap-2 px-4 py-4"
          }`}
        >
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F43F5E]/15 font-display text-lg font-bold text-[#F43F5E] ring-1 ring-[#F43F5E]/30">
              L
            </span>
            {!isCompact && (
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-semibold leading-none text-white">
                  Lingua
                </p>
                <p className="mt-1 truncate text-[10px] font-semibold uppercase tracking-wider text-[#F43F5E]">
                  Command Center
                </p>
              </div>
            )}
          </Link>
          {!isMobile ? (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              title={collapsed ? "توسيع القائمة" : "طي القائمة"}
              className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-xs text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              {collapsed ? "◀" : "▶"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs text-slate-300"
            >
              ✕
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {!isCompact && (
            <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              الأقسام الرئيسية
            </p>
          )}

          {visibleDashboardItems.map((item) => {
            const isActive =
              activeRoute === "/" && activeSection === item.id;
            const commonClass = `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
              isActive
                ? "bg-[#F43F5E]/15 text-[#F43F5E] ring-1 ring-[#F43F5E]/30"
                : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
            } ${isCompact ? "justify-center" : ""}`;

            if (activeRoute === "/" && onSelectSection) {
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => {
                    onSelectSection(item.id);
                    setMobileOpen(false);
                  }}
                  className={commonClass}
                >
                  <span className="flex items-center justify-center text-base leading-none">
                  {item.icon === "community" ? (
                    <MessageSquare className="h-4 w-4" />
                  ) : item.icon === "events" ? (
                    <Trophy className="h-4 w-4" />
                  ) : (
                    item.icon
                  )}
                </span>
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </button>
              );
            }

            return (
              <Link
                key={item.id}
                href={`/?tab=${item.id}`}
                title={item.label}
                onClick={() => setMobileOpen(false)}
                className={commonClass}
              >
                <span className="flex items-center justify-center text-base leading-none">
                  {item.icon === "community" ? (
                    <MessageSquare className="h-4 w-4" />
                  ) : item.icon === "events" ? (
                    <Trophy className="h-4 w-4" />
                  ) : (
                    item.icon
                  )}
                </span>
                {!isCompact && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}

          <div className="my-3 border-t border-white/[0.08]" />

          {!isCompact && (
            <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              أدوات التقييم
            </p>
          )}

          {ROUTE_ITEMS.map((item) => {
            const isActive = activeRoute === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                onClick={() => setMobileOpen(false)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                  isActive
                    ? "bg-[#F43F5E]/15 text-[#F43F5E] ring-1 ring-[#F43F5E]/30"
                    : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
                } ${isCompact ? "justify-center" : ""}`}
              >
                <span className="flex items-center justify-center text-base leading-none">
                  {item.icon === "community" ? (
                    <MessageSquare className="h-4 w-4" />
                  ) : item.icon === "events" ? (
                    <Trophy className="h-4 w-4" />
                  ) : (
                    item.icon
                  )}
                </span>
                {!isCompact && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Footer Staff Info */}
        <div className="border-t border-white/[0.08] p-3">
          {!isCompact ? (
            <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#090A0F]/70 p-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">
                  أ. {staffName}
                </p>
                <p className="mt-0.5 text-[10px] font-semibold text-[#F43F5E]">
                  {isAdmin ? "صلاحية الإدارة (Admin)" : "حساب مدرس (Teacher)"}
                </p>
              </div>
              <LogoutButton />
            </div>
          ) : (
            <div className="flex justify-center">
              <LogoutButton compact />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex min-h-screen bg-[#090A0F] text-white">
      {/* Subtle Ambient Obsidian Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 right-1/4 h-96 w-96 rounded-full bg-[#F43F5E]/[0.06] blur-3xl" />
        <div className="absolute bottom-0 left-1/4 h-96 w-96 rounded-full bg-indigo-500/[0.05] blur-3xl" />
      </div>

      {/* Desktop Fixed Right Sidebar (RTL) */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-e border-white/[0.08] bg-[#11131C]/95 backdrop-blur-xl transition-all duration-200 lg:block ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-start bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="h-full w-72 border-e border-white/[0.08] bg-[#11131C]"
          >
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Widescreen Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Top Command Bar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#090A0F]/85 px-5 py-3.5 backdrop-blur-xl lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="فتح القائمة"
              className="rounded-xl border border-white/[0.08] bg-[#11131C] px-3 py-2 text-xs font-bold text-slate-200 lg:hidden"
            >
              ☰
            </button>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                {pageTitle}
              </h1>
              {pageSubtitle && (
                <p className="text-xs text-slate-400">{pageSubtitle}</p>
              )}
            </div>
          </div>

          {headerActions && (
            <div className="flex flex-wrap items-center gap-2">
              {headerActions}
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-5 py-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
