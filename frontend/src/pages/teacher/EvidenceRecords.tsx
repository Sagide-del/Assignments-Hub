import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Save,
  Trash2,
  Download,
  FileText,
  CheckCircle2,
} from "lucide-react";
import { productivityApi as api } from "../../api/productivity.api";
import { apiErrorMessage } from "../../api/axios";
type Row = Record<string, any>;
type Template = {
  kind: string;
  title: string;
  purpose: string;
  fields: { key: string; label: string; type: string; required: boolean }[];
  columns: string[];
};
export default function EvidenceRecords({
  period,
  initialKind,
  category,
  dirty,
}: {
  period: { term: string; year: number };
  initialKind?: string;
  category?: string;
  dirty: (v: boolean) => void;
}) {
  const [templates, setTemplates] = useState<Template[]>([]),
    [records, setRecords] = useState<Row[]>([]),
    [kind, setKind] = useState(initialKind || "ASSESSMENTS"),
    [selected, setSelected] = useState<Row | null>(null),
    [title, setTitle] = useState(""),
    [values, setValues] = useState<Record<string, string>>({}),
    [rows, setRows] = useState<string[][]>([]),
    [url, setUrl] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [changed, setChanged] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const template = templates.find((t) => t.kind === kind);
  const reload = async () =>
    setRecords(await api.get("productivity/evidence", period));
  useEffect(() => {
    Promise.all([
      api.get("productivity/evidence/templates"),
      api.get("productivity/evidence", period),
    ])
      .then(([t, r]) => {
        setTemplates(t);
        setRecords(r);
      })
      .catch((e) => setError(apiErrorMessage(e)));
  }, [period.term, period.year]);
  useEffect(() => {
    dirty(changed);
    return () => dirty(false);
  }, [changed, dirty]);
  const edit = () => {
    setChanged(true);
    setConfirmed(false);
    setNotice("");
  };
  const canLeave = () =>
    !changed || window.confirm("Discard unsaved evidence record changes?");
  async function load(record: Row | null, nextKind = kind) {
    if (!canLeave()) return;
    setBusy(true);
    setError("");
    try {
      const full = record
        ? await api.get("productivity/evidence/" + record.id)
        : null;
      setSelected(full);
      setKind(full?.kind || nextKind);
      setTitle(full?.title || "");
      setValues(full?.document_json?.values || {});
      setRows(full?.document_json?.rows || []);
      setUrl(full?.url || "");
      setConfirmed(full?.document_json?.confirmed || false);
      setChanged(false);
      setNotice("");
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function save(status: string) {
    setBusy(true);
    setError("");
    try {
      const result = await api.save(
        "productivity/evidence" + (selected ? "/" + selected.id : ""),
        {
          ...period,
          kind,
          title: title.trim() || template?.title,
          notes: "",
          url,
          applicable: true,
          ...(selected ? { revision: selected.revision } : {}),
          document_json: { status, values, rows, confirmed },
        },
        Boolean(selected),
      );
      setSelected(result);
      setTitle(result.title);
      setChanged(false);
      setNotice(
        status === "PREPARED"
          ? "Record prepared. Regenerate your TPAD portfolio to include it."
          : "Draft saved. Complete and confirm it before downloading.",
      );
      await reload();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function download() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await api.download(
        "productivity/evidence/" + selected.id + "/pdf",
        undefined,
        `${kind.toLowerCase()}-record.pdf`,
      );
    } catch (e: any) {
      setError(
        e?.response?.status === 403
          ? "Subscription required for downloads."
          : apiErrorMessage(e),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset disabled={busy} className="tp-fieldset">
      <div className="tp-section-head">
        <div>
          <h2>
            {category === "TEACHING_AIDS"
              ? "Teaching aids"
              : "Evidence records"}
          </h2>
          <p>
            {category === "TEACHING_AIDS"
              ? "Plan a teaching aid and record its classroom use. This is a design/use record, not a ready-made resource library."
              : "Fill in real teaching evidence. Save a draft, check it, then prepare a branded document."}
          </p>
        </div>
        <button onClick={() => load(null)}>
          <Plus size={15} />
          New record
        </button>
      </div>
      <div className="tp-evidence-layout">
        <aside className="tp-evidence-browser">
          <label>
            Record category
            <select
              aria-label="Record category"
              value={kind}
              onChange={(e) => load(null, e.target.value)}
            >
              {templates
                .filter((t) => !category || t.kind === category)
                .map((t) => (
                  <option key={t.kind} value={t.kind}>
                    {t.title}
                  </option>
                ))}
            </select>
          </label>
          <h3>Saved records</h3>
          {records
            .filter((r) => r.kind === kind && r.document_json)
            .map((r) => (
              <button
                key={r.id}
                aria-pressed={selected?.id === r.id}
                onClick={() => load(r)}
              >
                <FileText size={15} />
                <span>
                  {r.title}
                  <small>
                    {r.document_json.status === "PREPARED"
                      ? "Prepared · teacher-supplied"
                      : "Draft"}
                  </small>
                </span>
              </button>
            ))}
          {!records.some((r) => r.kind === kind && r.document_json) && (
            <p className="tp-muted">No saved records in this category.</p>
          )}
        </aside>
        <section className="tp-evidence-editor">
          {template && (
            <>
              <div className="tp-evidence-purpose">
                <h3>{template.title}</h3>
                <p>{template.purpose}</p>
              </div>
              <label>
                Document title
                <input
                  maxLength={200}
                  value={title}
                  placeholder={template.title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    edit();
                  }}
                />
              </label>
              <div className="tp-two">
                {template.fields.map((f) => (
                  <label key={f.key}>
                    {f.label}
                    {f.required && <span className="tp-muted"> *</span>}
                    {f.type === "long" ? (
                      <textarea
                        rows={4}
                        value={values[f.key] || ""}
                        maxLength={3000}
                        onChange={(e) => {
                          setValues({ ...values, [f.key]: e.target.value });
                          edit();
                        }}
                      />
                    ) : (
                      <input
                        type={f.type === "date" ? "date" : "text"}
                        maxLength={3000}
                        value={values[f.key] || ""}
                        onChange={(e) => {
                          setValues({ ...values, [f.key]: e.target.value });
                          edit();
                        }}
                      />
                    )}
                  </label>
                ))}
              </div>
              {template.columns.length > 0 && (
                <section>
                  <div className="tp-section-head">
                    <h3>Record entries</h3>
                    <button
                      disabled={rows.length >= 60}
                      onClick={() => {
                        setRows([...rows, template.columns.map(() => "")]);
                        edit();
                      }}
                    >
                      <Plus size={14} />
                      Add entry
                    </button>
                  </div>
                  <div className="tp-evidence-entries">
                    {rows.map((row, i) => (
                      <div className="tp-evidence-entry" key={i}>
                        <b>Entry {i + 1}</b>
                        {template.columns.map((c, j) => (
                          <label key={c}>
                            {c}
                            <input
                              aria-label={`${c} entry ${i + 1}`}
                              value={row[j] || ""}
                              maxLength={1000}
                              onChange={(e) => {
                                setRows(
                                  rows.map((r, ri) =>
                                    ri === i
                                      ? r.map((v, ci) =>
                                          ci === j ? e.target.value : v,
                                        )
                                      : r,
                                  ),
                                );
                                edit();
                              }}
                            />
                          </label>
                        ))}
                        <button
                          aria-label={`Remove entry ${i + 1}`}
                          onClick={() => {
                            setRows(rows.filter((_, ri) => ri !== i));
                            edit();
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              <label>
                Supporting evidence link (optional)
                <input
                  type="url"
                  placeholder="https://…"
                  value={url}
                  maxLength={2000}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    edit();
                  }}
                />
              </label>
              <label className="tp-checkbox">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => {
                    setConfirmed(e.target.checked);
                    setChanged(true);
                    setNotice("");
                  }}
                />
                I have checked the completed record against my actual work. This
                is not an official approval or signature.
              </label>
              <div className="tp-actions">
                <button onClick={() => void save("DRAFT")}>
                  <Save size={15} />
                  Save draft
                </button>
                <button
                  className="tp-primary"
                  disabled={!confirmed}
                  onClick={() => void save("PREPARED")}
                >
                  <CheckCircle2 size={15} />
                  Prepare record
                </button>
                <button
                  disabled={
                    changed || selected?.document_json?.status !== "PREPARED"
                  }
                  onClick={() => void download()}
                >
                  <Download size={15} />
                  Download PDF
                </button>
                {selected && (
                  <button
                    aria-label="Delete saved record"
                    onClick={() => {
                      if (window.confirm("Delete this evidence record?")) {
                        setBusy(true);
                        api
                          .remove("evidence", selected.id)
                          .then(async () => {
                            setSelected(null);
                            setValues({});
                            setRows([]);
                            setTitle("");
                            setUrl("");
                            setConfirmed(false);
                            setChanged(false);
                            await reload();
                          })
                          .catch((e) => setError(apiErrorMessage(e)))
                          .finally(() => setBusy(false));
                      }
                    }}
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                )}
              </div>
              <p className="tp-muted">
                Create, preview and edit free. Downloads use your existing
                teacher subscription. Obtain required signatures and check the
                current TSC portal requirements before submitting.
              </p>
            </>
          )}
          {notice && (
            <p role="status" className="tp-status">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="tp-error">
              {error}
              {error.startsWith("Subscription required") && (
                <Link to="/teacher/subscribe">Unlock downloads</Link>
              )}
            </p>
          )}
        </section>
      </div>
    </fieldset>
  );
}
