import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type { UserRole } from "@/types/domain";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: UserRole;
}

export async function getOptionalUser(): Promise<AuthenticatedUser | null> {
  try {
    const session = await auth();
    if (!session?.user?.id || !session.user.email) {
      return null;
    }
    return {
      id: session.user.id,
      name: session.user.name || session.user.email,
      email: session.user.email,
      image: session.user.image,
      role: session.user.role === "admin" ? "admin" : "student",
    };
  } catch {
    return null;
  }
}

export async function requireUserOrRedirect(
  callbackPath = "/"
): Promise<AuthenticatedUser> {
  const user = await getOptionalUser();
  if (!user) {
    redirect(`/signin?callbackUrl=${encodeURIComponent(callbackPath)}`);
  }
  return user;
}

export async function requireAdminOrRedirect(): Promise<AuthenticatedUser> {
  const user = await requireUserOrRedirect("/admin");
  if (user.role !== "admin") {
    redirect("/?error=admin_required");
  }
  return user;
}

export async function requireApiUser(): Promise<
  | { user: AuthenticatedUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const user = await getOptionalUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in with Google." },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export async function requireApiAdmin(): Promise<
  | { user: AuthenticatedUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const authResult = await requireApiUser();
  if (authResult.errorResponse) return authResult;
  if (authResult.user.role !== "admin") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Administrator privileges required for this action." },
        { status: 403 }
      ),
    };
  }
  return { user: authResult.user, errorResponse: null };
}
