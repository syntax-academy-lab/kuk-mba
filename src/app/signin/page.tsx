import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowRight, GraduationCap, Lock, ShieldCheck } from "lucide-react";
import { isGoogleOAuthConfigured, signIn } from "@/auth";
import { getOptionalUser } from "@/lib/auth-guards";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

interface SignInPageProps {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}

async function SignInContent({ searchParams }: SignInPageProps) {
  const [user, resolvedParams] = await Promise.all([
    getOptionalUser(),
    searchParams,
  ]);
  const callbackUrl = resolvedParams.callbackUrl || "/";
  if (user) {
    redirect(callbackUrl.startsWith("/") ? callbackUrl : "/");
  }

  const googleReady = isGoogleOAuthConfigured();
  const errorMsg = resolvedParams.error;

  async function googleLoginAction() {
    "use server";
    await signIn("google", {
      redirectTo: callbackUrl.startsWith("/") ? callbackUrl : "/",
    });
  }

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-[#e4dfd3] bg-white p-6 shadow-xs sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f4c5c] text-white">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-editorial text-2xl font-semibold text-[#17191c]">
              Sign in to KUK MBA Prep
            </h1>
            <p className="text-xs text-[#6e7580]">
              Google Sign-In via Auth.js · No password required
            </p>
          </div>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3.5 text-xs text-[#b91c1c]"
          >
            Sign-in could not be completed ({errorMsg}). Verify your Google OAuth
            credentials and authorized redirect URI.
          </div>
        ) : null}

        {!googleReady ? (
          <div
            role="status"
            className="mb-6 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-4 text-xs leading-relaxed text-[#78350f]"
          >
            <div className="mb-2 flex items-center gap-2 font-semibold text-[#92400e]">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Google OAuth Environment Variables Not Configured Yet
            </div>
            <p className="mb-2">
              To enable Google Sign-In on this instance, set these server-side environment
              variables in <code className="font-code font-semibold">.env.local</code> and
              restart the server:
            </p>
            <ul className="list-disc space-y-1 pl-4 font-code text-[11px]">
              <li>AUTH_GOOGLE_ID</li>
              <li>AUTH_GOOGLE_SECRET</li>
              <li>AUTH_SECRET</li>
              <li>ADMIN_EMAILS (optional comma-separated admin Gmail addresses)</li>
            </ul>
          </div>
        ) : null}

        <form action={googleLoginAction}>
          <button
            type="submit"
            disabled={!googleReady}
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#0f4c5c] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0a3844] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            Continue with Google
          </button>
        </form>

        <div className="mt-6 space-y-3 border-t border-[#e4dfd3] pt-5 text-xs text-[#4f5661]">
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#0f4c5c]" aria-hidden="true" />
            <p>
              <strong>Student privacy guaranteed:</strong> Your test attempts, scores,
              bookmarks, and weak-topic analytics remain private to your Google account.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-[#0f4c5c]"
              aria-hidden="true"
            />
            <p>
              <strong>Role-based access:</strong> Configured administrator Google accounts
              automatically unlock PDF ingestion, syllabus editing, and question review.
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl bg-[#f3efe6]/80 p-4 text-xs">
          <p className="font-semibold text-[#17191c]">
            Want to preview the interface before configuring OAuth?
          </p>
          <p className="mt-1 text-[#4f5661]">
            Explore the syllabus and try an interactive sample practice quiz right away.
          </p>
          <Link
            href="/test/sample?mode=practice&count=5"
            className="mt-3 inline-flex items-center gap-1.5 font-semibold text-[#0f4c5c] hover:underline"
          >
            Launch 5-Question Sample Practice
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function SignInPage(props: SignInPageProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-lg px-4 py-12">
              <div className="h-96 animate-pulse rounded-2xl border border-[#e4dfd3] bg-white" />
            </div>
          }
        >
          <SignInContent searchParams={props.searchParams} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
