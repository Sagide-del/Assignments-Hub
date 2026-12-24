import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { AssignmentHubWordmark } from "../ui/Logo";
import type { LoginType } from "./LoginTabs";

export function AuthFrame({
  account,
  mode,
  children,
  teacherRegistration = false,
  traineeRegistration = false,
  title,
  subtitle,
  registration: offerRegistration = true,
}: {
  account: LoginType;
  mode: "login" | "register";
  teacherRegistration?: boolean;
  traineeRegistration?: boolean;
  fixedSchoolCode?: string;
  title?: string;
  subtitle?: string;
  /** False where an account can never be created by the visitor. */
  registration?: boolean;
  children: ReactNode;
}) {
  const registration = mode === "register";
  return (
    <main className="min-h-screen bg-[#f6f8f5] px-4 py-6 text-[#101820] sm:py-12">
      <div className="mx-auto max-w-md">
        <div className="relative mb-8 flex justify-center pt-10 sm:mb-9">
          <Link to="/" aria-label="Assignment Hub home" className="block rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#647f42]">
            <AssignmentHubWordmark size="auth" />
          </Link>
          <Link
            to="/"
            className="absolute left-0 top-0 inline-flex min-h-8 items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft size={14} />
            Home
          </Link>
        </div>
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_6px_28px_rgba(16,24,32,0.025)] sm:p-8">
          <header className="mb-7">
            <h1 className="text-2xl font-semibold tracking-tight">
              {title ?? (registration
                ? account === "independent"
                  ? traineeRegistration ? "Create your trainee account" : teacherRegistration ? "Create your teacher account" : "Create your account"
                  : "School-provided account"
                : "Sign in")}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {subtitle ?? (registration
                ? traineeRegistration ? "Your documents. Your own workspace." : teacherRegistration ? "Your teaching tools. Your own workspace." : "Independent learner registration."
                : traineeRegistration ? "Your diploma studies and teaching practice." : "One account. Your learning workspace.")}
            </p>
          </header>
          {children}
          {offerRegistration && <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm">
            {registration ? (
              <Link to={traineeRegistration ? "/login?account=trainee" : "/login"} className="font-medium text-[#496d35]">
                Already have an account? Sign in
              </Link>
            ) : (
              <Link
                to={`/register?account=${traineeRegistration ? "trainee" : "independent"}`}
                className="font-medium text-[#496d35]"
              >
                Create an account
              </Link>
            )}
          </div>}
        </section>
        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-400">
          <LockKeyhole size={12} />
          Secure access
        </p>
      </div>
    </main>
  );
}
