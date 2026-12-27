import { useRef, useState } from "react";
import { X } from "lucide-react";
import { apiErrorMessage } from "../../../api/axios";
import { cslLogbookApi, cslToday, type CslCurriculum, type CslLog } from "../../../api/csl-logbook.api";
import { dark, field } from "./shared";

/** Logs one activity. An activity that was sent back opens here with its old text, and is saved as a new entry. */
export function ActivityForm({ curriculum, from, topic = "", onClose, onSaved }: { curriculum?: CslCurriculum; from?: CslLog; topic?: string; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(from?.activity_name ?? ""), [reflection, setReflection] = useState(from?.description ?? ""), [hours, setHours] = useState(from ? String(from.hours_logged) : ""),
    [date, setDate] = useState(from?.activity_date.slice(0, 10) ?? cslToday()), [subStrand, setSubStrand] = useState(from?.sub_strand ?? topic),
    [photo, setPhoto] = useState<File | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const submissionKey = useRef(crypto.randomUUID()), dialog = useRef<HTMLDialogElement | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (photo && photo.size > 5 * 1024 * 1024) return setError("Choose a photo smaller than 5 MB.");
    setBusy(true); setError("");
    const form = new FormData();
    form.append("activity_name", name.trim());
    form.append("description", reflection.trim());
    form.append("hours_logged", hours);
    form.append("activity_date", date);
    form.append("submission_key", submissionKey.current);
    if (subStrand) form.append("sub_strand", subStrand);
    if (photo) form.append("photo", photo);
    try {
      await cslLogbookApi.log(form);
      onSaved(); onClose();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save the activity. You can try again safely."));
    } finally { setBusy(false); }
  }
  return (
    <dialog ref={(node) => { dialog.current = node; if (node && !node.open) node.showModal(); }} aria-labelledby="csl-form-title" onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-auto rounded-xl border border-slate-200 bg-white p-0 text-[#101820] shadow-xl backdrop:bg-slate-950/40">
      <header className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
        <h2 id="csl-form-title" className="font-semibold">{from ? "Correct this activity" : "Log an activity"}</h2>
        <button type="button" aria-label="Close" onClick={onClose} disabled={busy} className="-mr-2 grid h-11 w-11 place-items-center rounded-lg hover:bg-slate-100"><X size={18} /></button>
      </header>
      <form onSubmit={(e) => void submit(e)} className="space-y-4 p-5">
        {from?.rejection_comment ? <p className="border-l-4 border-l-red-600 pl-3 text-sm"><b className="font-semibold">Your teacher said:</b> {from.rejection_comment}</p> : null}
        <label className="block text-sm font-semibold">What did you do?
          <input required minLength={3} maxLength={120} disabled={busy} value={name} onChange={(e) => setName(e.target.value)} placeholder="Example: Led a reading group for Grade 4" className={field} /></label>
        <div className="grid grid-cols-2 gap-4">
          <label className="text-sm font-semibold">Date
            <input type="date" required max={cslToday()} min="2020-01-01" disabled={busy} value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
          <label className="text-sm font-semibold">Hours
            <input type="number" required min={0.01} max={24} step={0.01} disabled={busy} value={hours} onChange={(e) => setHours(e.target.value)} placeholder="2.5" className={field} /></label>
        </div>
        {curriculum ? (
          <label className="block text-sm font-semibold">Curriculum topic <span className="font-normal text-slate-600">(optional)</span>
            <select disabled={busy} value={subStrand} onChange={(e) => setSubStrand(e.target.value)} className={field}>
              <option value="">Not linked to a topic</option>
              {curriculum.strands.map((s) => <optgroup key={s.title} label={s.title}>{s.subStrands.map((x) => <option key={x.no} value={x.no}>{x.no} {x.title}</option>)}</optgroup>)}
            </select></label>
        ) : null}
        <label className="block text-sm font-semibold">Your reflection
          <textarea required minLength={30} maxLength={3000} rows={5} disabled={busy} value={reflection} onChange={(e) => setReflection(e.target.value)} placeholder="What was your part? Who did it help? What did you learn?" className={`${field} resize-y leading-6`} />
          <span className="mt-1 block text-xs font-normal text-slate-600">{reflection.trim().length < 30 ? `At least 30 characters. ${30 - reflection.trim().length} to go.` : "AI reads your activity name and reflection to suggest competencies. Do not write other people’s private details."}</span></label>
        <label className="block text-sm font-semibold">Photo <span className="font-normal text-slate-600">(optional)</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} className="mt-2 block w-full text-sm font-normal" />
          <span className="mt-1 block text-xs font-normal leading-5 text-slate-600">Show the work, not people’s faces. If someone can be recognised, ask them first; for a child, ask the parent. Up to 5 MB. Your school’s reviewers can see it.</span></label>
        {error ? <p role="alert" className="text-sm font-semibold text-red-700">{error}</p> : null}
        <button disabled={busy} className={`${dark} w-full`}>{busy ? "Saving…" : "Send to teacher"}</button>
      </form>
    </dialog>
  );
}
