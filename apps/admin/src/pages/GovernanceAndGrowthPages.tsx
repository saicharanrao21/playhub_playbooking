import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, Plus, Send, Trash2 } from 'lucide-react';
import type { ConnectorSummary } from '@playhub/api-contracts';
import { apiRequest } from '../api/client';
import {
  EmptyState,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  SuccessToast,
} from '../components/UiPrimitives';

export function CouponsPage() {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [code, setCode] = useState('');
  const [discountValue, setDiscountValue] = useState('15');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/coupons');
      setCoupons(res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    try {
      await apiRequest('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          description: `Platform Promo ${discountValue}% Off`,
          discountType: 'PERCENTAGE',
          discountValue: Number(discountValue),
          validFrom: new Date().toISOString(),
          validTo: new Date(Date.now() + 90 * 86400000).toISOString(),
        }),
      });
      setCode('');
      setToast('Coupon published');
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const toggle = async (id: string, next: boolean) => {
    await apiRequest(`/admin/coupons/${id}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: next }),
    });
    await load();
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Promotions & Coupons" subtitle="Create marketplace discount codes and toggle campaign status" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <form onSubmit={createCoupon} className="mb-6 flex flex-wrap gap-3">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="PROMO CODE" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm uppercase" />
        <input value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} type="number" placeholder="%" className="w-28 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm" />
        <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950">
          <Plus className="h-4 w-4" /> Create Coupon
        </button>
      </form>

      <div className="space-y-3">
        {coupons.map((c) => (
          <div key={c.id} className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div>
              <div className="font-mono font-bold text-emerald-400">{c.code}</div>
              <div className="text-xs text-slate-400">{c.description} • Redeemed {c._count?.couponRedemptions ?? 0} times</div>
            </div>
            <button onClick={() => toggle(c.id, !c.isActive)} className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs">
              {c.isActive ? 'Disable' : 'Activate'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MembershipsLoyaltyPage() {
  const [memData, setMemData] = useState<any>({ items: [], plans: [] });
  const [loyalty, setLoyalty] = useState<any>({ transactions: [], topAccounts: [] });
  const [userEmail, setUserEmail] = useState('');
  const [pointsDelta, setPointsDelta] = useState('100');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [m, l] = await Promise.all([apiRequest('/admin/memberships'), apiRequest('/admin/loyalty')]);
      setMemData(m);
      setLoyalty(l);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const adjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/loyalty/adjust', {
        method: 'POST',
        body: JSON.stringify({ userEmail, pointsDelta: Number(pointsDelta), description: 'Console points grant' }),
      });
      setUserEmail('');
      setToast('Loyalty balance adjusted cleanly');
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Memberships & Loyalty Ledger" subtitle="Inspect membership plans and adjust athlete loyalty balances" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <form onSubmit={adjustPoints} className="mb-6 flex flex-wrap gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <input value={userEmail} onChange={(e) => setUserEmail(e.target.value)} type="email" required placeholder="Customer email" className="w-64 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
        <input value={pointsDelta} onChange={(e) => setPointsDelta(e.target.value)} type="number" required placeholder="Points delta" className="w-36 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950">Adjust Loyalty Points</button>
      </form>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="mb-3 text-base font-bold">Membership Plans ({memData.plans?.length ?? 0})</h2>
          {memData.plans?.map((p: any) => (
            <div key={p.id} className="mb-2 flex items-center justify-between rounded-xl border border-slate-800 p-3 text-sm">
              <span>{p.name}</span>
              <StatusBadge status={p.status} />
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="mb-3 text-base font-bold">Top Loyalty Balances ({loyalty.topAccounts?.length ?? 0})</h2>
          {loyalty.topAccounts?.map((a: any) => (
            <div key={a.id} className="mb-2 flex items-center justify-between rounded-xl border border-slate-800 p-3 text-sm">
              <span>{a.user?.email}</span>
              <span className="font-bold text-amber-400">{a.pointsBalance} PTS</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SupportTicketsPage() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/support/tickets');
      setTickets(res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateTicketStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/admin/support/tickets/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, notes: `Updated to ${status} in Admin Console` }),
      });
      setToast(`Ticket moved to ${status}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Customer Support Console" subtitle="Manage escalated customer tickets and response SLAs" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />
      {tickets.length === 0 ? (
        <EmptyState title="Inbox clear" description="All customer support tickets have been resolved." />
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center">
              <div>
                <div className="font-semibold text-white">{t.subject}</div>
                <div className="text-xs text-slate-400">{t.description}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={t.status} />
                {t.status !== 'RESOLVED' && (
                  <button
                    onClick={() => updateTicketStatus(t.id, 'RESOLVED')}
                    className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-400"
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function NotificationsBroadcastPage() {
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('ALL');
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/notifications');
      setItems(res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const broadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/admin/notifications/broadcast', {
        method: 'POST',
        body: JSON.stringify({ title, body, audience }),
      });
      setTitle('');
      setBody('');
      setToast(`Broadcast delivered to ${res.sentCount} users.`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Platform Communications & Broadcasts" subtitle="Send targeted notifications across customers and venue partners" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <form onSubmit={broadcast} className="mb-6 space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap gap-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Announcement title" className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
          <select value={audience} onChange={(e) => setAudience(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm">
            <option value="ALL">All Users</option>
            <option value="CUSTOMERS">Customers Only</option>
            <option value="PARTNERS">Partners Only</option>
          </select>
        </div>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={2} placeholder="Message body..." className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
        <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950">
          <Send className="h-4 w-4" /> Send Platform Broadcast
        </button>
      </form>

      <div className="space-y-2">
        {items.map((n) => (
          <div key={n.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-sm">
            <div>
              <div className="font-semibold text-white">{n.title}</div>
              <div className="text-xs text-slate-400">{n.user?.email} • {n.message}</div>
            </div>
            <StatusBadge status={n.type} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ConnectorsPage() {
  const [connectors, setConnectors] = useState<ConnectorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [testingCat, setTestingCat] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/connectors');
      setConnectors(Array.isArray(res) ? res : []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const switchProvider = async (category: string, activeProvider: string, isEnabled: boolean) => {
    try {
      await apiRequest(`/admin/connectors/${category}`, {
        method: 'PUT',
        body: JSON.stringify({ activeProvider, isEnabled }),
      });
      setToast(`${category} active provider updated to ${activeProvider}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const runHealthTest = async (category: string) => {
    setTestingCat(category);
    try {
      const res = await apiRequest(`/admin/connectors/${category}/test`, { method: 'POST' });
      setToast(`${category} health check: ${res.healthStatus} — ${res.detail}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTestingCat(null);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader
        title="Connectors & Integrations Hub"
        subtitle="Configure active providers across Payments, Email, SMS, WhatsApp, Push, Storage, Maps, Telemetry & KYC without exposing secrets"
        onRefresh={load}
      />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {connectors.map((c) => (
          <div key={c.category} className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">{c.category}</div>
                <h3 className="text-base font-bold text-white">{c.label}</h3>
                <p className="mt-1 text-xs text-slate-400">{c.description}</p>
              </div>
              <StatusBadge status={c.healthStatus} />
            </div>

            <div className="mt-4 flex items-center gap-2">
              <select
                value={c.activeProvider}
                onChange={(e) => switchProvider(c.category, e.target.value, c.isEnabled)}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {c.providers?.map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.isConfigured ? '(Ready)' : '(Missing Secrets)'}
                  </option>
                ))}
              </select>

              <button
                onClick={() => runHealthTest(c.category)}
                disabled={testingCat === c.category}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/25"
              >
                <Play className="h-3.5 w-3.5" />
                {testingCat === c.category ? 'Testing...' : 'Test'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RbacRolesPage() {
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/roles')
      .then((res) => setRoles(Array.isArray(res) ? res : []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Roles & RBAC Permissions" subtitle="Inspect platform and partner RBAC definitions and attached permission grants" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {roles.map((r) => (
          <div key={r.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">{r.name}</span>
              <span className="text-xs text-slate-400">{r._count?.memberships ?? 0} members</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">{r.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(r.permissions || []).slice(0, 14).map((p: any) => (
                <span key={p.id} className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                  {p.action}:{p.resource}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AuditLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/audit-logs?limit=50');
      setLogs(res?.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Immutable Security Audit Trail" subtitle="Deep-redacted mutation & security events across all tenants" onRefresh={load} />
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 uppercase text-slate-400">
            <tr>
              <th className="p-3.5">Action</th>
              <th>Resource</th>
              <th>Actor</th>
              <th>Status</th>
              <th className="p-3.5">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="p-3.5 font-mono text-emerald-400">{l.action}</td>
                <td>{l.resource}</td>
                <td>{l.user?.email || 'System'}</td>
                <td><StatusBadge status={l.status} /></td>
                <td className="p-3.5 text-slate-400">{new Date(l.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FeatureFlagsPage() {
  const [flags, setFlags] = useState<any[]>([]);
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/feature-flags');
      setFlags(Array.isArray(res) ? res : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const upsertFlag = async (payload: any) => {
    await apiRequest('/admin/feature-flags', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setToast(`Updated feature flag ${payload.key}`);
    await load();
  };

  const removeFlag = async (flagKey: string) => {
    await apiRequest(`/admin/feature-flags/${flagKey}`, { method: 'DELETE' });
    await load();
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Feature Flags & Rollouts" subtitle="Dynamically toggle platform capabilities across mobile & web clients" onRefresh={load} />
      <SuccessToast message={toast} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          upsertFlag({ key, name, isEnabled: true, rolloutPercentage: 100 });
          setKey('');
          setName('');
        }}
        className="mb-6 flex flex-wrap gap-3"
      >
        <input value={key} onChange={(e) => setKey(e.target.value)} required placeholder="flag_key" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-mono" />
        <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Display Name" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950">Add Flag</button>
      </form>

      <div className="space-y-3">
        {flags.map((f) => (
          <div key={f.id} className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div>
              <div className="font-semibold text-white">{f.name}</div>
              <div className="font-mono text-xs text-slate-400">{f.key} • {f.rolloutPercentage}% rollout</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => upsertFlag({ key: f.key, name: f.name, description: f.description, isEnabled: !f.isEnabled, rolloutPercentage: f.rolloutPercentage })}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                  f.isEnabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> {f.isEnabled ? 'Enabled' : 'Disabled'}
              </button>
              <button onClick={() => removeFlag(f.key)} className="rounded-xl p-1.5 text-rose-400 hover:bg-rose-500/15">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SystemSettingsPage() {
  const [settings, setSettings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/settings');
      setSettings(Array.isArray(res) ? res : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateSetting = async (s: any, nextVal: string) => {
    const parsed = Number.isNaN(Number(nextVal)) ? nextVal : Number(nextVal);
    await apiRequest(`/admin/settings/${encodeURIComponent(s.key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value: parsed, category: s.category, description: s.description, isPublic: s.isPublic }),
    });
    setToast(`Updated ${s.key}`);
    await load();
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="System Settings" subtitle="Global platform operational defaults persisted in PostgreSQL" onRefresh={load} />
      <SuccessToast message={toast} />

      <div className="space-y-3">
        {settings.map((s) => (
          <div key={s.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center">
            <div>
              <div className="font-mono text-sm font-bold text-white">{s.key}</div>
              <div className="text-xs text-slate-400">{s.description || s.category}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-emerald-400">
                {JSON.stringify(s.value)}
              </span>
              <button
                onClick={() => updateSetting(s, String(Number(s.value || 0) + 1))}
                className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs hover:bg-slate-800"
              >
                +1
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
