import { useEffect, useId, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { directionOf } from "./language";

const button = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 disabled:opacity-50";
const speech = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);
const find = (tag: string) => speech()?.getVoices().find((v) => v.lang.replace("_", "-").toLowerCase().split("-")[0] === tag.toLowerCase().split("-")[0]) ?? null;

/** Reads the words with a voice already on the device. The words can always be read on the page instead. */
export function Listening({ text, tag, languageName }: { text: string; tag: string | null; languageName: string | null }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null), [checked, setChecked] = useState(false);
  const [speaking, setSpeaking] = useState(false), [failed, setFailed] = useState(false), [shown, setShown] = useState(false), id = useId();
  useEffect(() => {
    const synth = speech();
    const look = () => { const found = tag ? find(tag) : null; setVoice(found); if (found || !synth) setChecked(true); };
    look();
    // Voices can arrive a moment after the page.
    synth?.addEventListener?.("voiceschanged", look);
    const wait = window.setTimeout(() => setChecked(true), 1500);
    return () => { window.clearTimeout(wait); synth?.removeEventListener?.("voiceschanged", look); synth?.cancel(); };
  }, [tag]);
  const play = (rate: number) => {
    const synth = speech();
    if (!synth || !voice) return;
    synth.cancel(); setFailed(false);
    const words = new SpeechSynthesisUtterance(text);
    words.voice = voice; words.lang = voice.lang; words.rate = rate;
    words.onend = () => setSpeaking(false);
    words.onerror = (e) => { setSpeaking(false); if (!["canceled", "interrupted"].includes(e.error)) setFailed(true); };
    setSpeaking(true); synth.speak(words);
  };
  const missing = checked && !voice;
  return (
    <section aria-label="Listen" className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-[#101820]">Listen</h2>
      {voice ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => play(0.9)}><Volume2 size={16} aria-hidden="true" />Play</button>
          <button type="button" className={button} onClick={() => play(0.6)}><Volume2 size={16} aria-hidden="true" />Play slowly</button>
          <button type="button" className={button} disabled={!speaking} onClick={() => { speech()?.cancel(); setSpeaking(false); }}><Square size={14} aria-hidden="true" />Stop</button>
        </div>
      ) : missing ? <p className="mt-2 text-sm leading-6 text-slate-700">This device has no {languageName ?? "suitable"} voice. Read the words below, or ask someone to read them aloud to you.</p> : <p role="status" className="mt-2 text-sm text-slate-600">Looking for a voice on this device…</p>}
      {voice ? <p className="mt-2 text-xs text-slate-600">This is a computer voice, so some sounds may differ from a real speaker.</p> : null}
      {failed ? <p role="alert" className="mt-2 text-sm text-red-700">The voice could not play. Read the words instead.</p> : null}
      {missing ? null : <button type="button" className={`${button} mt-3`} aria-expanded={shown} aria-controls={id} onClick={() => setShown(!shown)}>{shown ? "Hide the words" : "Show the words"}</button>}
      <p id={id} hidden={!shown && !missing} lang={tag ?? undefined} dir={directionOf(tag)} className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 leading-8 text-[#101820]">{text}</p>
    </section>
  );
}

export function SignVideo({ url, description }: { url: string; description: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <section aria-label="Watch" className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-[#101820]">Watch</h2>
      {failed ? <p role="alert" className="mt-2 text-sm text-red-700">The video could not play on this device. Use the description below.</p> : <video controls playsInline preload="metadata" src={url} onError={() => setFailed(true)} aria-label={description} className="mt-3 w-full rounded-xl bg-black" />}
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{description}</p>
    </section>
  );
}
