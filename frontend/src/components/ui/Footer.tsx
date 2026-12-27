import { LegalLinks } from "./Legal";

/** Shared footer, rendered once by DashboardLayout on every signed-in workspace. */
export function Footer() {
  return (
    <footer className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-slate-200 px-4 py-4 text-xs text-slate-600 print:hidden md:px-6 lg:px-8">
      <p>© {new Date().getFullYear()} Andolih EdTech Studios</p>
      <LegalLinks />
    </footer>
  );
}
