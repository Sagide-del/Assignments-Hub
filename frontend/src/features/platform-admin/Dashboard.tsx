import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { schoolsApi } from "../../api/schools.api";
import { usersApi } from "../../api/users.api";
import { api, apiErrorMessage } from "../../api/axios";
import { uploadsApi } from "../../api/uploads.api";
import type { School } from "../../types";

type Profile = {
  name: string;
  type: "DAY" | "BOARDING";
  contactEmail: string;
  phone: string;
  address: string;
  logoUrl: string;
};
const blank: Profile = {
  name: "",
  type: "DAY",
  contactEmail: "",
  phone: "",
  address: "",
  logoUrl: "",
};
function password() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}Aa1!`;
}
function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90dvh] w-full max-w-lg overflow-auto rounded-xl bg-white p-5 shadow-xl"
      >
        <header className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button aria-label="Close dialog" className="p-2" onClick={close}>
            ✕
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
export function PlatformAdminDashboard() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["schools"],
    queryFn: schoolsApi.findAll,
  });
  const [search, setSearch] = useState("");
  const [profile, setProfile] = useState<Profile>(blank);
  const [edit, setEdit] = useState<School | null>(null);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [admin, setAdmin] = useState<School | null>(null);
  const [credentials, setCredentials] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState("");
  const [remove, setRemove] = useState<School | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const refresh = () => client.invalidateQueries({ queryKey: ["schools"] });
  function openAdmin(school: School) {
    setAdmin(school);
    setAdminName("");
    setEmail(school.contactEmail ?? "");
    setSecret(password());
    setCredentials(false);
    setError("");
  }
  const save = useMutation({
    mutationFn: () => {
      const dto = {
        ...profile,
        contactEmail: profile.contactEmail || undefined,
        logoUrl: profile.logoUrl || undefined,
      };
      return edit ? schoolsApi.update(edit.id, dto) : schoolsApi.create(dto);
    },
    onSuccess: async (school) => {
      setOpen(false);
      setMessage(`${school.name} saved. School code: ${school.code}`);
      await refresh();
      if (!edit) openAdmin(school);
    },
    onError: (e) => setError(apiErrorMessage(e, "Unable to save school")),
  });
  const createAdmin = useMutation({
    mutationFn: () =>
      usersApi.create({
        name: adminName,
        email,
        password: secret,
        role: "SCHOOL_ADMIN",
        schoolId: admin!.id,
      }),
    onSuccess: () => {
      setCredentials(true);
      setError("");
    },
    onError: (e) =>
      setError(apiErrorMessage(e, "Unable to create administrator")),
  });
  const deletion = useMutation({
    mutationFn: () =>
      api.delete(`/schools/${remove!.id}`, { data: { confirmation } }),
    onSuccess: async () => {
      setRemove(null);
      setMessage("School permanently deleted.");
      await refresh();
    },
    onError: (e) => setError(apiErrorMessage(e, "Unable to delete school")),
  });
  async function logo(file?: File) {
    if (!file) return;
    if (file.type !== "image/png" || file.size > 2 * 1024 * 1024) {
      setError("Choose a PNG logo up to 2 MB.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const result = await uploadsApi.uploadSingle(file);
      setProfile((v) => ({ ...v, logoUrl: result.url }));
    } catch (e) {
      setError(apiErrorMessage(e, "Logo upload failed"));
    } finally {
      setUploading(false);
    }
  }
  const rows =
    query.data?.filter((s) =>
      `${s.name} ${s.code}`.toLowerCase().includes(search.toLowerCase()),
    ) ?? [];
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Schools</h1>
          <p className="mt-1 text-sm text-slate-500">
            School profiles, branding and administrator access.
          </p>
        </div>
        <button
          className="rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white"
          onClick={() => {
            setEdit(null);
            setProfile(blank);
            setError("");
            setOpen(true);
          }}
        >
          Add school
        </button>
      </header>
      {message && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {message}
        </p>
      )}
      {query.isError && (
        <p role="alert">
          {apiErrorMessage(query.error, "Unable to load schools")}
        </p>
      )}
      <label className="block text-sm">
        Find a school
        <input
          className="mt-2 block w-full max-w-md rounded-lg border p-3"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="School name or code"
        />
      </label>
      <p className="text-xs text-slate-500">
        Personal teaching workspaces and the independent learner container are
        excluded.
      </p>
      <div className="divide-y overflow-hidden rounded-xl border bg-white">
        {rows.map((s) => (
          <div
            className="flex flex-wrap items-center justify-between gap-4 p-4"
            key={s.id}
          >
            <div className="flex items-center gap-3">
              {s.logoUrl ? (
                <img
                  className="h-11 w-11 object-contain"
                  src={s.logoUrl}
                  alt={`${s.name} logo`}
                />
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded bg-slate-100 font-semibold">
                  {s.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div>
                <strong>{s.name}</strong>
                <p className="text-xs text-slate-500">
                  {s.code} · {s.type} · {s.contactEmail ?? "No email"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="rounded border px-3 py-2 text-sm"
                onClick={() => openAdmin(s)}
              >
                Create admin
              </button>
              <button
                className="rounded border px-3 py-2 text-sm"
                onClick={() => {
                  setEdit(s);
                  setProfile({
                    name: s.name,
                    type: s.type,
                    contactEmail: s.contactEmail ?? "",
                    phone: s.phone ?? "",
                    address: s.address ?? "",
                    logoUrl: s.logoUrl ?? "",
                  });
                  setError("");
                  setOpen(true);
                }}
              >
                Edit profile
              </button>
              <button
                className="rounded border border-red-200 px-3 py-2 text-sm text-red-700"
                onClick={() => {
                  setRemove(s);
                  setConfirmation("");
                  setError("");
                }}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
        {query.isLoading && <p className="p-4">Loading schools…</p>}
        {!query.isLoading && !query.isError && !rows.length && (
          <p className="p-4">No matching schools.</p>
        )}
      </div>
      {open && (
        <Modal
          title={edit ? "Edit school profile" : "Create school"}
          close={() => {
            if (!save.isPending && !uploading) setOpen(false);
          }}
        >
          <form
            className="space-y-4"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setError("");
              save.mutate();
            }}
          >
            {(["name", "contactEmail", "phone", "address"] as const).map(
              (key) => (
                <label className="block text-sm" key={key}>
                  {
                    {
                      name: "School name",
                      contactEmail: "Contact email",
                      phone: "School phone",
                      address: "Address",
                    }[key]
                  }
                  <input
                    className="mt-1 block w-full rounded-lg border p-3"
                    required={key === "name"}
                    minLength={key === "name" ? 2 : undefined}
                    type={
                      key === "contactEmail"
                        ? "email"
                        : key === "phone"
                          ? "tel"
                          : "text"
                    }
                    value={profile[key]}
                    onChange={(e) =>
                      setProfile({ ...profile, [key]: e.target.value })
                    }
                  />
                </label>
              ),
            )}
            <label className="block text-sm">
              School type
              <select
                className="ml-3 rounded border p-2"
                value={profile.type}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    type: e.target.value as Profile["type"],
                  })
                }
              >
                <option value="DAY">Day</option>
                <option value="BOARDING">Boarding</option>
              </select>
            </label>
            <label className="block text-sm">
              School logo · PNG, max 2 MB
              <input
                type="file"
                accept="image/png"
                className="mt-2 block w-full"
                disabled={uploading}
                onChange={(e) => void logo(e.target.files?.[0])}
              />
            </label>
            {profile.logoUrl && (
              <img
                src={profile.logoUrl}
                className="h-16 w-16 object-contain"
                alt="School logo preview"
              />
            )}
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <button
              disabled={save.isPending || uploading}
              className="w-full rounded-lg bg-slate-900 p-3 text-white disabled:opacity-50"
            >
              {uploading
                ? "Uploading logo…"
                : save.isPending
                  ? "Saving…"
                  : edit
                    ? "Save profile"
                    : "Create school & set up admin"}
            </button>
          </form>
        </Modal>
      )}
      {admin && (
        <Modal
          title={
            credentials
              ? "Administrator credentials"
              : `Create admin · ${admin.name}`
          }
          close={() => {
            if (!createAdmin.isPending) {
              setAdmin(null);
              setSecret("");
            }
          }}
        >
          {credentials ? (
            <div className="space-y-4">
              <p className="text-sm">
                Save these details now and share them privately with the school
                administrator.
              </p>
              <dl className="space-y-3 rounded-lg bg-slate-50 p-4 text-sm">
                {[
                  ["Login", "https://assignmenthub.co.ke/login"],
                  ["School code", admin.code],
                  ["Email", email],
                  ["Password", secret],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="break-all font-mono">{v}</dd>
                  </div>
                ))}
              </dl>
              <button
                className="w-full rounded bg-slate-900 p-3 text-white"
                onClick={() => {
                  setAdmin(null);
                  setSecret("");
                }}
              >
                I have saved the credentials
              </button>
            </div>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                createAdmin.mutate();
              }}
            >
              {[
                ["Full name", adminName, setAdminName],
                ["Email", email, setEmail],
                ["Temporary password", secret, setSecret],
              ].map(([label, value, setter]) => (
                <label className="block text-sm" key={label as string}>
                  {label as string}
                  <input
                    autoComplete="off"
                    className="mt-1 block w-full rounded-lg border p-3"
                    required
                    minLength={label === "Temporary password" ? 12 : 2}
                    type={label === "Email" ? "email" : "text"}
                    value={value as string}
                    onChange={(e) =>
                      (setter as (v: string) => void)(e.target.value)
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                className="text-sm underline"
                onClick={() => setSecret(password())}
              >
                Generate another password
              </button>
              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
              <button
                disabled={createAdmin.isPending}
                className="w-full rounded-lg bg-slate-900 p-3 text-white"
              >
                {createAdmin.isPending ? "Creating…" : "Create administrator"}
              </button>
            </form>
          )}
        </Modal>
      )}
      {remove && (
        <Modal
          title="Permanently delete school"
          close={() => {
            if (!deletion.isPending) setRemove(null);
          }}
        >
          <p className="text-sm">
            Delete <strong>{remove.name}</strong> and its cascade-linked records
            permanently. This cannot be undone. Schools with financial or
            protected linked records cannot be deleted here.
          </p>
          <label className="mt-4 block text-sm">
            Type <strong>{remove.code}</strong> to confirm
            <input
              className="mt-2 block w-full rounded border p-3"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              autoComplete="off"
            />
          </label>
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            className="mt-4 w-full rounded bg-red-700 p-3 text-white disabled:opacity-50"
            disabled={deletion.isPending || confirmation !== remove.code}
            onClick={() => deletion.mutate()}
          >
            {deletion.isPending ? "Deleting…" : "Permanently delete school"}
          </button>
        </Modal>
      )}
    </div>
  );
}
