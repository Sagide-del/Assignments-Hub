const LINKS = [["/privacy/", "Privacy policy"], ["/terms/", "Terms and conditions"], ["/cookies/", "Cookie policy"]] as const;

/** Plain links, because these are static pages outside the app. */
export function LegalLinks({ className = "", newTab = false }: { className?: string; newTab?: boolean }) {
  return <nav aria-label="Legal" className={className}><ul className="flex flex-wrap gap-x-6 gap-y-3">{LINKS.map(([href, label]) => <li key={href}><a href={href} {...(newTab ? { target: "_blank", rel: "noopener" } : {})} className="underline-offset-4 hover:underline">{label}</a></li>)}</ul></nav>;
}
const link = (href: string, label: string) => <a href={href} target="_blank" rel="noopener" className="font-semibold text-[#101820] underline underline-offset-2">{label}</a>;

/** Shown above every button that creates an account. */
export function AgreeNote() {
  return <p className="text-sm leading-6 text-slate-700">By creating an account you accept our {link("/terms/", "terms and conditions")}. Our {link("/privacy/", "privacy policy")} explains how we use your data.</p>;
}
export function AgreeCheck({ checked, onChange, school = false }: { checked: boolean; onChange: (v: boolean) => void; school?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-700">
      <input type="checkbox" required checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#101820]" />
      <span>I am 18 or older, or my parent{school ? ", guardian or school" : " or guardian"} agrees to this account. I accept the {link("/terms/", "terms and conditions")} and have read the {link("/privacy/", "privacy policy")}.</span>
    </label>
  );
}
