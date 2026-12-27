import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { acceptTerms, LEGAL_VERSION, termsAccepted } from "../../api/terms.api";
import { useAuthStore } from "../../store/auth.store";
import { AgreeCheck, LegalLinks } from "./Legal";

/** Work with a timer or unsent answers. The question waits until the learner leaves these pages. */
const BUSY = /^\/student\/(kjsea-mock-test|assignments)\/|\/recall\//;

/**
 * Asks an account that has not accepted the current terms to do so, once for each version. The operator's own
 * account is not asked. If the check or the save fails, nobody is locked out: the question comes back next time.
 */
export function TermsPrompt({ onLogout }: { onLogout: () => void }) {
  const user = useAuthStore((s) => s.user), { pathname } = useLocation(), cache = useQueryClient();
  const queryKey = ["terms-accepted", user?.id, LEGAL_VERSION];
  const accepted = useQuery({ queryKey, queryFn: termsAccepted, enabled: !!user && user.role !== "PLATFORM_ADMIN", staleTime: Infinity, retry: 1 });
  const close = () => cache.setQueryData(queryKey, true);
  const save = useMutation({ mutationFn: acceptTerms, onSuccess: close });
  const [agreed, setAgreed] = useState(false), box = useRef<HTMLDialogElement>(null);
  const learner = user?.role === "STUDENT", open = accepted.data === false && !BUSY.test(pathname);
  useEffect(() => { if (open && !box.current?.open) box.current?.showModal(); }, [open]);
  if (!open) return null;
  return (
    <dialog ref={box} aria-labelledby="terms-title" onCancel={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === "Escape") e.preventDefault(); }} className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl bg-white p-6 text-[#101820] backdrop:bg-black/50">
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="space-y-4">
        <h2 id="terms-title" className="text-xl font-semibold tracking-tight">Please accept our terms</h2>
        <p className="text-sm leading-6 text-slate-700">We have published terms and conditions, a privacy policy and a cookie policy. Your work and your account stay the same.</p>
        <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-slate-700">
          <li>We use your data to run the learning service. We do not sell it.</li>
          <li>Paid access does not renew by itself.</li>
          <li>You can ask to see, correct or delete your data.</li>
        </ul>
        <LegalLinks newTab className="text-sm font-semibold [&_a]:underline" />
        {learner ? <AgreeCheck school checked={agreed} onChange={setAgreed} /> : <p className="text-sm leading-6 text-slate-700">By choosing Accept and continue, you accept the terms and conditions and confirm that you have read the privacy policy.</p>}
        {save.isError ? <p role="alert" className="text-sm leading-6 text-red-700">Your answer could not be saved. Try again, or <button type="button" onClick={close} className="font-semibold underline">continue for now</button> and we will ask next time.</p> : null}
        <div className="flex flex-wrap gap-3">
          <button disabled={save.isPending || (learner && !agreed)} className="min-h-11 flex-1 rounded-lg bg-[#101820] px-4 text-sm font-semibold text-white disabled:opacity-50 sm:flex-none">{save.isPending ? "Saving…" : "Accept and continue"}</button>
          <button type="button" onClick={onLogout} className="min-h-11 flex-1 rounded-lg border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-50 sm:flex-none">Log out</button>
        </div>
      </form>
    </dialog>
  );
}
