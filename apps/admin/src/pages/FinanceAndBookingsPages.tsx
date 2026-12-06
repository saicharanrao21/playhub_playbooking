import React, { useEffect, useState } from 'react';
import { apiRequest, formatInr } from '../api/client';
import {
  EmptyState,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  SuccessToast,
} from '../components/UiPrimitives';

export function BookingsOversightPage() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/bookings?limit=50');
      setBookings(res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const overrideStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/admin/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason: 'Platform admin intervention' }),
      });
      setToast(`Booking ${id.slice(0, 8)} moved to ${status}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Global Bookings Oversight" subtitle="Monitor and intervene on court reservations across all partners" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
            <tr>
              <th className="p-4">Venue & Court</th>
              <th>Customer</th>
              <th>Org</th>
              <th>Amount</th>
              <th>Status</th>
              <th className="p-4 text-right">Override</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {bookings.map((b) => (
              <tr key={b.id}>
                <td className="p-4">
                  <div className="font-semibold text-white">{b.facility?.venue?.name || 'Arena'}</div>
                  <div className="text-xs text-slate-400">{b.facility?.name} • {new Date(b.startTime).toLocaleString()}</div>
                </td>
                <td className="text-xs">{b.user?.email}</td>
                <td className="text-xs">{b.organization?.name}</td>
                <td className="font-semibold">{formatInr(b.totalPrice)}</td>
                <td><StatusBadge status={b.status} /></td>
                <td className="space-x-2 p-4 text-right">
                  {b.status === 'PENDING' && (
                    <button onClick={() => overrideStatus(b.id, 'CONFIRMED')} className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs text-emerald-400">
                      Confirm
                    </button>
                  )}
                  {b.status !== 'CANCELLED' && (
                    <button onClick={() => overrideStatus(b.id, 'CANCELLED')} className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs text-rose-400">
                      Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PaymentsPage() {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/payments?limit=50');
      setPayments(res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const issueRefund = async (paymentId: string) => {
    try {
      await apiRequest(`/admin/payments/${paymentId}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Admin issued refund from dashboard' }),
      });
      setToast('Refund executed across payment provider');
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Payments & Refunds" subtitle="Track captured orders, provider references, and trigger instant refunds" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
            <tr>
              <th className="p-4">Order Ref</th>
              <th>Customer</th>
              <th>Gateway</th>
              <th>Amount</th>
              <th>Status</th>
              <th className="p-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="p-4 font-mono text-xs">{p.providerOrderId || p.id.slice(0, 10)}</td>
                <td className="text-xs">{p.booking?.user?.email || 'N/A'}</td>
                <td>{p.provider}</td>
                <td className="font-semibold">{formatInr(p.amount)}</td>
                <td><StatusBadge status={p.status} /></td>
                <td className="p-4 text-right">
                  {p.status === 'CAPTURED' && (
                    <button onClick={() => issueRefund(p.id)} className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-semibold text-rose-400">
                      Issue Refund
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DisputesPage() {
  const [disputes, setDisputes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/support/disputes');
      setDisputes(res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resolve = async (id: string, decision: string) => {
    try {
      await apiRequest(`/admin/support/disputes/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ decision, resolutionNotes: `Admin resolution: ${decision}` }),
      });
      setToast(`Dispute resolved cleanly (${decision})`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Refunds & Dispute Arbitration" subtitle="Adjudicate customer disputes with full refund, goodwill credits, or rejection" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      {disputes.length === 0 ? (
        <EmptyState title="No disputes in queue" description="Platform disputes appear here when customers file a claim." />
      ) : (
        <div className="space-y-3">
          {disputes.map((d) => (
            <div key={d.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{d.reason}</span>
                  <StatusBadge status={d.status} />
                </div>
                <p className="mt-1 text-sm text-slate-300">{d.description}</p>
              </div>
              {d.status === 'OPEN' && (
                <div className="flex gap-2">
                  <button onClick={() => resolve(d.id, 'FULL_REFUND')} className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-400">
                    Full Refund
                  </button>
                  <button onClick={() => resolve(d.id, 'REJECT')} className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-400">
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettlementsPayoutsPage() {
  const [payouts, setPayouts] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [partners, setPartners] = useState<any[]>([]);
  const [orgId, setOrgId] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [p, s, orgs] = await Promise.all([
        apiRequest('/admin/finance/payouts'),
        apiRequest('/admin/finance/settlements'),
        apiRequest('/admin/partners?limit=50').catch(() => ({ items: [] })),
      ]);
      setPayouts(Array.isArray(p) ? p : p?.items || []);
      setSettlements(Array.isArray(s) ? s : s?.items || []);
      const orgList = orgs?.items || [];
      setPartners(orgList);
      if (!orgId && orgList.length > 0) setOrgId(orgList[0].id);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const generateSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId) return;
    const endDate = new Date().toISOString();
    const startDate = new Date(Date.now() - 30 * 86400000).toISOString();
    try {
      await apiRequest('/admin/finance/settlements/generate', {
        method: 'POST',
        body: JSON.stringify({ organizationId: orgId, startDate, endDate }),
      });
      setToast('Generated 30-day partner settlement batch');
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const completePayout = async (id: string) => {
    const ref = `UTR_${Date.now()}`;
    try {
      await apiRequest(`/admin/finance/payouts/${id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ providerReference: ref }),
      });
      setToast(`Marked payout complete (${ref})`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Settlements & Partner Payouts" subtitle="Execute partner bank transfers and monitor ledger reconciliation" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <form onSubmit={generateSettlement} className="mb-6 flex flex-wrap gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <select
          value={orgId}
          onChange={(e) => setOrgId(e.target.value)}
          className="min-w-64 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        >
          {partners.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
        <button type="submit" className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950">
          Generate 30-Day Settlement
        </button>
      </form>

      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="mb-3 text-base font-bold">Partner Payouts Queue ({payouts.length})</h2>
          {payouts.length === 0 ? (
            <p className="text-sm text-slate-500">No payouts initiated.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th className="py-2">Organization</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3">{p.organization?.name || p.organizationId}</td>
                    <td className="font-semibold">{formatInr(p.amount)}</td>
                    <td><StatusBadge status={p.status} /></td>
                    <td className="text-right">
                      {p.status === 'PROCESSING' && (
                        <button onClick={() => completePayout(p.id)} className="rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-400">
                          Mark Settled
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="mb-3 text-base font-bold">Generated Settlements ({settlements.length})</h2>
          {settlements.length === 0 ? (
            <p className="text-sm text-slate-500">No settlement batches generated yet.</p>
          ) : (
            <div className="space-y-2 text-sm">
              {settlements.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-800 p-3">
                  <span>{s.organizationId}</span>
                  <span>Gross {formatInr(s.grossAmount)} • Net {formatInr(s.netAmount)}</span>
                  <StatusBadge status={s.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CommissionsPage() {
  const [configs, setConfigs] = useState<any[]>([]);
  const [name, setName] = useState('Standard Platform Fee');
  const [pct, setPct] = useState('12');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/finance/commissions');
      setConfigs(Array.isArray(res) ? res : res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/finance/commissions', {
        method: 'POST',
        body: JSON.stringify({ name, percentage: Number(pct), isActive: true }),
      });
      setToast('Commission rule saved');
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Marketplace Commissions" subtitle="Configure platform take-rate percentages and organization overrides" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <form onSubmit={create} className="mb-6 flex flex-wrap gap-3">
        <input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm" placeholder="Rule Name" />
        <input value={pct} onChange={(e) => setPct(e.target.value)} type="number" className="w-32 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm" placeholder="%" />
        <button type="submit" className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950">Add Rule</button>
      </form>

      <div className="space-y-3">
        {configs.map((c) => (
          <div key={c.id} className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div>
              <div className="font-semibold text-white">{c.name}</div>
              <div className="text-xs text-slate-400">Scope: {c.organizationId || 'Global Default'}</div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-lg font-bold text-emerald-400">{c.percentage}%</span>
              <StatusBadge status={c.isActive ? 'ACTIVE' : 'PAUSED'} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
