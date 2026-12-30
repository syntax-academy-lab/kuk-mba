import { Suspense } from "react";
import { getOptionalUser } from "@/lib/auth-guards";
import { signOut } from "@/auth";
import { NavbarClient } from "@/components/NavbarClient";

async function NavbarSessionLoader() {
  const user = await getOptionalUser();

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return <NavbarClient user={user} signOutAction={handleSignOut} />;
}

export function Navbar() {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-40 border-b border-[#e4dfd3] bg-[#fbf9f5]/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <span className="font-editorial text-lg font-semibold text-[#17191c]">
              KUK MBA Prep Studio
            </span>
            <div className="h-8 w-32 animate-pulse rounded-md bg-[#f3efe6]" />
          </div>
        </header>
      }
    >
      <NavbarSessionLoader />
    </Suspense>
  );
}
