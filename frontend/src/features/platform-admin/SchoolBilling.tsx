import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiErrorMessage } from "../../api/axios";
import { paymentApi } from "../../api/subscriptions.api";
import type {
  BillingPaymentTransaction,
  InvoiceStatus,
  PaymentStatus,
} from "../../types";

function formatCurrency(amount: number | null | undefined) {
  if (amount === null || amount === undefined) return "KES 0";
  return `KES ${amount.toLocaleString()}`;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Not available";
  return new Date(value).toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function PlatformBilling() {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<
    number | null
  >(null);

  const reconciliationQuery = useQuery({
    queryKey: ["platform-billing-reconciliation"],
    queryFn: paymentApi.getReconciliation,
  });

  const transactionsQuery = useQuery({
    queryKey: ["platform-billing-transactions"],
    queryFn: () => paymentApi.getTransactions(),
  });

  const invoicesQuery = useQuery({
    queryKey: ["platform-billing-invoices"],
    queryFn: () => paymentApi.getInvoices(),
  });

  async function refreshBillingData() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["platform-billing-reconciliation"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["platform-billing-transactions"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["platform-billing-invoices"],
      }),
    ]);
  }

  const approveMutation = useMutation({
    mutationFn: (transactionId: number) =>
      paymentApi.approveTransaction(transactionId),
    onSuccess: async () => {
      setNotice(
        "Payment approved and the related billing records have been refreshed.",
      );
      await refreshBillingData();
    },
    onError: (error) =>
      setNotice(apiErrorMessage(error, "Unable to approve this payment")),
  });

  const rejectMutation = useMutation({
    mutationFn: ({
      transactionId,
      reason,
    }: {
      transactionId: number;
      reason?: string;
    }) => paymentApi.rejectTransaction(transactionId, reason),
    onSuccess: async () => {
      setNotice("Payment rejected and removed from the verification queue.");
      await refreshBillingData();
    },
    onError: (error) =>
      setNotice(apiErrorMessage(error, "Unable to reject this payment")),
  });

  function rejectTransaction(transaction: BillingPaymentTransaction) {
    const reason = window.prompt(
      "Enter a rejection reason for the school billing record:",
    );
    if (reason === null) return;
    rejectMutation.mutate({
      transactionId: transaction.id,
      reason: reason.trim() || undefined,
    });
  }

  async function downloadInvoice(invoiceId: number, invoiceNumber: string) {
    setDownloadingInvoiceId(invoiceId);
    setNotice(null);
    try {
      const blob = await paymentApi.downloadInvoice(invoiceId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${invoiceNumber}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setNotice(apiErrorMessage(error, "Unable to download the invoice PDF"));
    } finally {
      setDownloadingInvoiceId(null);
    }
  }

  const transactions = transactionsQuery.data ?? [];
  const invoices = invoicesQuery.data ?? [];
  const pendingTransactions = transactions.filter(
    (transaction) => transaction.status === "AWAITING_VERIFICATION",
  );
  const isReviewing = approveMutation.isPending || rejectMutation.isPending;

  return (
    <div className="space-y-7 pb-10">
      <header>
        <h1 className="text-2xl font-semibold">
          School invoices & verification
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manual school payments and billing history.
        </p>
      </header>
      {[transactionsQuery, invoicesQuery, reconciliationQuery].some(
        (q) => q.isError,
      ) && (
        <p
          role="alert"
          className="rounded border border-red-200 p-3 text-red-700"
        >
          Some billing records could not be loaded. Reload before making a
          decision.
        </p>
      )}

      {notice ? (
        <div
          className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700 shadow-sm"
          role="status"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-semibold text-[#101820] hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white ">
        <SectionHeader
          eyebrow="Manual payments"
          title="Payment verification queue"
          description="Review school payment references and supporting records before activating subscriptions."
          count={pendingTransactions.length}
        />
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <TableHeading>School</TableHeading>
                <TableHeading>Amount</TableHeading>
                <TableHeading>Method</TableHeading>
                <TableHeading>Reference</TableHeading>
                <TableHeading>Date</TableHeading>
                <TableHeading align="right">Action</TableHeading>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactionsQuery.isLoading ? (
                <EmptyTableRow
                  columns={6}
                  message="Loading payments awaiting verification..."
                />
              ) : pendingTransactions.length === 0 ? (
                <EmptyTableRow
                  columns={6}
                  message="No payments are awaiting verification."
                />
              ) : (
                pendingTransactions.map((transaction) => (
                  <tr key={transaction.id} className="text-slate-600">
                    <TableCell>
                      <p className="font-semibold text-[#101820]">
                        {transaction.school?.name ?? "School unavailable"}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {transaction.school?.code ??
                          `School ${transaction.schoolId}`}
                      </p>
                    </TableCell>
                    <TableCell strong>
                      {formatCurrency(transaction.amountKES)}
                    </TableCell>
                    <TableCell>{formatLabel(transaction.method)}</TableCell>
                    <TableCell>
                      {transaction.paymentReference ??
                        transaction.providerReference ??
                        "Not supplied"}
                    </TableCell>
                    <TableCell>{formatDate(transaction.createdAt)}</TableCell>
                    <TableCell align="right">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={isReviewing}
                          onClick={() => approveMutation.mutate(transaction.id)}
                          className="rounded-xl bg-[#B5E61D] px-4 py-2 text-xs font-semibold text-[#101820] transition hover:bg-[#a8d51b] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={isReviewing}
                          onClick={() => rejectTransaction(transaction)}
                          className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-red-300 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </TableCell>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="rounded-xl border border-slate-200 bg-white ">
          <SectionHeader
            eyebrow="Transactions"
            title="Payment history"
            description="A platform-wide record of initiated and confirmed school payments."
          />
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <TableHeading>School</TableHeading>
                  <TableHeading>Payment</TableHeading>
                  <TableHeading>Amount</TableHeading>
                  <TableHeading>Status</TableHeading>
                  <TableHeading>Date</TableHeading>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactionsQuery.isLoading ? (
                  <EmptyTableRow
                    columns={5}
                    message="Loading payment history..."
                  />
                ) : transactions.length === 0 ? (
                  <EmptyTableRow
                    columns={5}
                    message="No payment transactions are available yet."
                  />
                ) : (
                  transactions.map((transaction) => (
                    <tr key={transaction.id} className="text-slate-600">
                      <TableCell>
                        <p className="font-semibold text-[#101820]">
                          {transaction.school?.name ?? "School unavailable"}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {transaction.school?.code ??
                            `School ${transaction.schoolId}`}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p>{formatLabel(transaction.method)}</p>
                        <p className="mt-1 max-w-[190px] truncate text-xs text-slate-400">
                          {transaction.paymentReference ??
                            transaction.providerReference ??
                            "No provider reference"}
                        </p>
                      </TableCell>
                      <TableCell strong>
                        {formatCurrency(transaction.amountKES)}
                      </TableCell>
                      <TableCell>
                        <PaymentStatusBadge status={transaction.status} />
                      </TableCell>
                      <TableCell>
                        {formatDate(
                          transaction.confirmedAt ?? transaction.createdAt,
                        )}
                      </TableCell>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 ">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
            Reconciliation
          </p>
          <h2 className="mt-2 text-xl font-semibold text-[#101820]">
            Billing alignment
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Compare billing states across invoices, payments, and subscriptions.
          </p>
          {reconciliationQuery.isLoading ? (
            <p className="mt-6 text-sm text-slate-500">
              Loading reconciliation data...
            </p>
          ) : (
            <div className="mt-6 space-y-5">
              <ReconciliationGroup
                title="Invoices"
                rows={reconciliationQuery.data?.invoices ?? []}
                showAmount
              />
              <ReconciliationGroup
                title="Payments"
                rows={reconciliationQuery.data?.payments ?? []}
                showAmount
              />
              <ReconciliationGroup
                title="Subscriptions"
                rows={reconciliationQuery.data?.subscriptions ?? []}
              />
              <div className="flex items-center justify-between rounded-2xl bg-[#101820] px-4 py-4 text-white">
                <span className="text-sm text-slate-300">
                  Unreconciled invoices
                </span>
                <span className="text-xl font-semibold text-[#B5E61D]">
                  {reconciliationQuery.data?.unreconciledInvoices.length ?? 0}
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white ">
        <SectionHeader
          eyebrow="Invoices"
          title="Invoice management"
          description="Review issued invoices and download official PDF records."
          count={invoices.length}
        />
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <TableHeading>Invoice</TableHeading>
                <TableHeading>School</TableHeading>
                <TableHeading>Plan</TableHeading>
                <TableHeading>Amount</TableHeading>
                <TableHeading>Status</TableHeading>
                <TableHeading>Due date</TableHeading>
                <TableHeading align="right">Document</TableHeading>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoicesQuery.isLoading ? (
                <EmptyTableRow columns={7} message="Loading invoices..." />
              ) : invoices.length === 0 ? (
                <EmptyTableRow
                  columns={7}
                  message="No invoices have been generated yet."
                />
              ) : (
                invoices.map((invoice) => (
                  <tr key={invoice.id} className="text-slate-600">
                    <TableCell strong>{invoice.invoiceNumber}</TableCell>
                    <TableCell>
                      <p className="font-semibold text-[#101820]">
                        {invoice.school?.name ?? "School unavailable"}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {invoice.school?.code ?? `School ${invoice.schoolId}`}
                      </p>
                    </TableCell>
                    <TableCell>
                      {invoice.planSnapshot
                        ? formatLabel(invoice.planSnapshot)
                        : "Not assigned"}
                    </TableCell>
                    <TableCell strong>
                      {formatCurrency(invoice.amountKES)}
                    </TableCell>
                    <TableCell>
                      <InvoiceStatusBadge status={invoice.status} />
                    </TableCell>
                    <TableCell>{formatDate(invoice.dueAt)}</TableCell>
                    <TableCell align="right">
                      <button
                        type="button"
                        disabled={downloadingInvoiceId === invoice.id}
                        onClick={() =>
                          void downloadInvoice(
                            invoice.id,
                            invoice.invoiceNumber,
                          )
                        }
                        className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-[#101820] transition hover:border-[#101820] disabled:cursor-wait disabled:opacity-50"
                      >
                        {downloadingInvoiceId === invoice.id
                          ? "Preparing..."
                          : "Download PDF"}
                      </button>
                    </TableCell>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function SectionHeader({
  eyebrow,
  title,
  description,
  count,
}: {
  eyebrow: string;
  title: string;
  description: string;
  count?: number;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-200 p-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
          {eyebrow}
        </p>
        <h2 className="mt-2 text-xl font-semibold text-[#101820]">{title}</h2>
        <p className="mt-2 text-sm text-slate-500">{description}</p>
      </div>
      {count !== undefined ? (
        <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {count} records
        </span>
      ) : null}
    </div>
  );
}

function TableHeading({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <th
      className={`px-5 py-3 font-semibold ${align === "right" ? "text-right" : "text-left"}`}
    >
      {children}
    </th>
  );
}

function TableCell({
  children,
  align = "left",
  strong = false,
}: {
  children: React.ReactNode;
  align?: "left" | "right";
  strong?: boolean;
}) {
  return (
    <td
      className={`px-5 py-4 ${align === "right" ? "text-right" : "text-left"} ${strong ? "font-semibold text-[#101820]" : ""}`}
    >
      {children}
    </td>
  );
}

function EmptyTableRow({
  columns,
  message,
}: {
  columns: number;
  message: string;
}) {
  return (
    <tr>
      <td
        colSpan={columns}
        className="px-5 py-10 text-center text-sm text-slate-500"
      >
        {message}
      </td>
    </tr>
  );
}

function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const styles: Record<PaymentStatus, string> = {
    PENDING: "bg-slate-100 text-slate-700",
    PROCESSING: "bg-blue-50 text-blue-700",
    AWAITING_VERIFICATION: "bg-amber-50 text-amber-700",
    CONFIRMED: "bg-emerald-50 text-emerald-700",
    FAILED: "bg-red-50 text-red-700",
    REJECTED: "bg-red-50 text-red-700",
    CANCELLED: "bg-slate-100 text-slate-600",
  };
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}
    >
      {formatLabel(status)}
    </span>
  );
}

function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const styles: Record<InvoiceStatus, string> = {
    DRAFT: "bg-slate-100 text-slate-700",
    ISSUED: "bg-blue-50 text-blue-700",
    PAID: "bg-emerald-50 text-emerald-700",
    VOID: "bg-slate-100 text-slate-600",
    OVERDUE: "bg-red-50 text-red-700",
  };
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}
    >
      {formatLabel(status)}
    </span>
  );
}

function ReconciliationGroup({
  title,
  rows,
  showAmount = false,
}: {
  title: string;
  rows: Array<{
    status: string;
    _count: { status: number };
    _sum?: { amountKES: number | null };
  }>;
  showAmount?: boolean;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
        {title}
      </p>
      <div className="mt-2 space-y-2">
        {rows.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
            No records available.
          </p>
        ) : (
          rows.map((row) => (
            <div
              key={row.status}
              className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-3 text-sm"
            >
              <span className="text-slate-600">{formatLabel(row.status)}</span>
              <span className="text-right font-semibold text-[#101820]">
                {row._count.status}
                {showAmount && row._sum
                  ? ` · ${formatCurrency(row._sum.amountKES)}`
                  : ""}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
