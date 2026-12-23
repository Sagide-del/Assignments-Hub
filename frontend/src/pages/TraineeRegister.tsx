import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { apiErrorMessage } from "../api/axios";
import { authApi } from "../api/auth.api";
import { workspaceApi } from "../api/workspace.api";
import { useAuthStore } from "../store/auth.store";

const fields = [
  { key: "name", label: "Full name", type: "text", complete: "name", max: 120 },
  { key: "email", label: "Email address", type: "email", complete: "email", max: 200 },
  { key: "phone", label: "Phone number", type: "tel", complete: "tel", max: 20 },
  { key: "institution", label: "College (optional)", type: "text", complete: "organization", max: 150 },
  { key: "password", label: "Password (at least 12 characters)", type: "password", complete: "new-password", max: 72 },
  { key: "confirm", label: "Confirm password", type: "password", complete: "new-password", max: 72 },
] as const;

export default function TraineeRegister() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", institution: "", password: "", confirm: "" });
  const [year, setYear] = useState("");
  const [created, setCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input =
    "mt-1 w-full min-h-11 rounded-lg border border-slate-200 px-3 text-base focus:outline-none focus:ring-2 focus:ring-lime-400";
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) return setError("Passwords must match.");
    setBusy(true);
    try {
      if (!created) {
        await workspaceApi.registerTrainee({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.replace(/[\s()-]/g, ""),
          password: form.password,
          institution: form.institution.trim() || undefined,
          year_of_study: Number(year) || undefined,
        });
        setCreated(true);
      }
      useAuthStore.getState().setSession(await authApi.login(form.email.trim(), form.password));
      navigate("/trainee");
    } catch (caught) {
      setError(apiErrorMessage(caught, "Could not finish setup. If your account was created, sign in to continue."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-slate-600">For student teachers taking the Diploma in Teacher Education.</p>
      <fieldset disabled={busy || created} className="space-y-4 disabled:opacity-70">
        {fields.map((f) => (
          <label key={f.key} className="block text-sm font-medium">
            {f.label}
            <input
              className={input}
              type={f.type}
              autoComplete={f.complete}
              required={f.key !== "institution"}
              minLength={f.type === "password" ? 12 : undefined}
              maxLength={f.max}
              value={form[f.key]}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
            />
          </label>
        ))}
        <label className="block text-sm font-medium">
          Year of study (optional)
          <select className={input} value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">Not given</option>
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                Year {n}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      {error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {error}
        </p>
      )}
      <button
        disabled={busy}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#203e30] px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? "Creating account…" : "Create trainee account"}
        <ArrowRight size={16} />
      </button>
    </form>
  );
}
