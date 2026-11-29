import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Lock, Smartphone } from "lucide-react";
import { productivityApi as api } from "../../api/productivity.api";
import { apiErrorMessage } from "../../api/axios";
import "./productivity.css";
export default function TeacherSubscribe() {
  const [status, setStatus] = useState<any>(null),
    [phone, setPhone] = useState(""),
    [payment, setPayment] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const checking = useRef(false);
  const check = async (id?: string) => {
    if (checking.current) return;
    checking.current = true;
    setError("");
    try {
      if (id) {
        const current = await api.get("subscription/payment/" + id);
        setPayment({...current,id:current.id ?? current.paymentId ?? id});
      }
      const currentStatus = await api.get("subscription/status", id ? {recover:"false"} : undefined);
      setStatus(currentStatus);
      if (currentStatus.payment) setPayment({...currentStatus.payment,id:currentStatus.payment.id ?? currentStatus.payment.paymentId});
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally { checking.current = false; }
  };
  useEffect(() => {
    void check();
  }, []);
  useEffect(() => {
    if (!payment?.id || payment.status !== "PENDING") return;
    const timer = setInterval(() => void check(payment.id), 7000);
    const stop = setTimeout(() => clearInterval(timer), 300000);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [payment?.id, payment?.status]);
  const initiate = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api.save("subscription/initiate", { phone });
      setPayment({ id: result.paymentId, status: "PENDING" });
      await check(result.paymentId);
    } catch (e: any) {
      const id = e?.response?.data?.paymentId;
      if (id) setPayment({ id, status: "PENDING" });
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="tp-workspace" style={{ maxWidth: 640 }}>
      <Link to="/teacher/productivity" className="tp-actions">
        <ArrowLeft size={16} />
        Back to teaching workspace
      </Link>
      <header className="tp-header">
        <div>
          <span className="tp-eyebrow">TEACHER DOCUMENT DOWNLOADS</span>
          <h1>Keep your teaching file ready.</h1>
          <p>
            Generate, view and edit your documents free. Unlock PDF and Word downloads when
            you need them.
          </p>
        </div>
      </header>
      <section
        className="tp-panel"
        style={{ borderTop: "1px solid #dbe4dd", minHeight: 0 }}
      >
        {status?.isActive ? (
          <>
            <p className="tp-actions">
              <Check size={18} />
              Downloads active
            </p>
            <p>Access ends {new Date(status.expiresAt).toLocaleString()}.</p>
          </>
        ) : (
          <p className="tp-muted">Download access is currently inactive.</p>
        )}
        {status?.isActive && <Link to="/teacher/productivity" className="tp-primary">Continue to downloads</Link>}
        {status?.verificationPending && <p role="status" className="tp-muted">Payment verification is temporarily unavailable. Keep this reference and check again. Do not pay again.</p>}
        <div className="tp-section-head">
          <h2>KES 199</h2>
          <span>30 days of document downloads</span>
        </div>
        <p className="tp-muted">
          Timetable, schemes of work, lesson plans, notes, work records, conduct
          records and your compiled TPAD portfolio.
        </p>
        <label>
          Payer’s M-Pesa number
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="07XX XXX XXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={busy || payment?.status === "PENDING"}
          />
        </label>
        <button
          className="tp-primary"
          disabled={busy || status?.isActive || !phone || payment?.status === "PENDING"}
          onClick={() => void initiate()}
        >
          <Smartphone size={17} />
          {busy ? "Sending request…" : "Send M-Pesa prompt · KES 199"}
        </button>
        {payment && (
          <div className="tp-details">
            <b>
              {payment.status === "SUCCESS"
                ? "Payment confirmed"
                : payment.status === "FAILED"
                  ? "Payment failed"
                  : "Confirmation pending"}
            </b>
            <p className="tp-muted">Reference: {payment.id}</p>
            <button disabled={busy} onClick={() => void check(payment.id)}>
              Check payment status
            </button>
            {payment.status === "PENDING" && (
              <p className="tp-muted">
                Check the payer’s phone before trying again. If no prompt
                arrives, contact support with this reference.
              </p>
            )}
          </div>
        )}
        {error && (
          <p className="tp-error" role="alert">
            {error}
          </p>
        )}
        <p className="tp-muted tp-actions">
          <Lock size={15} />
          Processed by IntaSend. Enter your PIN only on your phone.
        </p>
        <p className="tp-muted">
          One payment buys 30 days. No automatic deductions. A renewal adds 30
          days to any active access.
        </p>
      </section>
    </main>
  );
}
