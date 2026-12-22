import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type StaffProfile = {
  role: "teacher" | "admin";
  full_name: string | null;
  specialty: string | null;
  bio: string | null;
  avatar_url: string | null;
  commission_rate: number;
};

export type StaffContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  email: string | null;
  isAdmin: boolean;
  fullName: string | null;
  profile: StaffProfile;
};

/**
 * Verifies the active Supabase session against the Auth server via getUser()
 * and loads the staff profile (teacher/admin). Cached per-request.
 */
export const getStaffSession = cache(async (): Promise<StaffContext | null> => {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, full_name, specialty, bio, avatar_url, commission_rate")
    .eq("id", user.id)
    .single();

  if (
    profileError ||
    !profile ||
    (profile.role !== "teacher" && profile.role !== "admin")
  ) {
    return null;
  }

  const normalizedRole = profile.role as "teacher" | "admin";
  const fullName = (profile.full_name as string | null)?.trim() || null;

  return {
    supabase,
    userId: user.id,
    email: user.email ?? null,
    isAdmin: normalizedRole === "admin",
    fullName,
    profile: {
      role: normalizedRole,
      full_name: fullName,
      specialty: (profile.specialty as string | null) ?? null,
      bio: (profile.bio as string | null) ?? null,
      avatar_url: (profile.avatar_url as string | null) ?? null,
      commission_rate: Number(profile.commission_rate ?? 20),
    },
  };
});

/**
 * Enforces teacher or admin authorization.
 * - In Server Actions / Route Handlers (default): throws an Error.
 * - In Server Components (`redirectOnFail: true`): redirects to `/login`.
 */
export async function requireTeacher(options?: {
  redirectOnFail?: boolean;
}): Promise<StaffContext> {
  const staff = await getStaffSession();
  if (!staff) {
    if (options?.redirectOnFail) {
      redirect("/login");
    }
    throw new Error("غير مصرّح — يلزم تسجيل الدخول بحساب مدرس أو أدمن");
  }
  return staff;
}

/**
 * Enforces admin-only authorization.
 */
export async function requireAdmin(options?: {
  redirectOnFail?: boolean;
}): Promise<StaffContext> {
  const staff = await requireTeacher(options);
  if (!staff.isAdmin) {
    if (options?.redirectOnFail) {
      redirect("/");
    }
    throw new Error("هذه العملية للأدمن فقط");
  }
  return staff;
}
