import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarCheck,
  Database,
  Download,
  Globe2,
  RefreshCw,
  Server,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, formatInr } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  ErrorBanner,
  KpiCard,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  SuccessToast,
} from '../components/UiPrimitives';

export function AdminLoginPage() {
  const { login, error, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) navigate('/');
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await login(email, password);
    setSubmitting(false);
    if (ok) navigate('/');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <Globe2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">PlayHub Admin Console</h1>
            <p className="text-xs text-slate-400">Enterprise Platform Governance</p>
          </div>
        </div>

        {error && <ErrorBanner error={error} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-400">
              Admin Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="superadmin@playhub.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-400">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {submitting ? 'Authenticating...' : 'Sign In to Admin Console'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function DashboardOverviewPage() {
  const [stats, setStats] = useState<any>(null);
  const [finance, setFinance] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [trends, setTrends] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, f, h, r] = await Promise.all([
        apiRequest('/admin/dashboard/stats'),
        apiRequest('/admin/finance/overview').catch(() => null),
        apiRequest('/admin/system/health').catch(() => null),
        apiRequest('/admin/analytics/overview?preset=LAST_30_DAYS').catch(() => ({ trends: [] })),
      ]);
      setStats(s);
      setFinance(f);
      setHealth(h);
      const ov = r?.overview;
      const fallbackTrends = ov
        ? [
            { date: 'Gross Volume', revenue: Number(ov.grossPaymentVolume || 0) },
            { date: 'Est. Commission', revenue: Number(ov.estimatedPlatformCommission || 0) },
          ]
        : [];
      setTrends(Array.isArray(r?.trends) ? r.trends : Array.isArray(r?.items) ? r.items : fallbackTrends);
    } catch (e: any) {
      setError(e.message);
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
      <PageHeader
        title="Platform Command Overview"
        subtitle="Real-time operational KPIs, financial health, and marketplace throughput"
        onRefresh={load}
        loading={loading}
      />

      {error && <ErrorBanner error={error} onRetry={load} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Registered Users"
          value={stats?.totalUsers ?? 0}
          hint="Verified customers & operators"
          icon={<Users className="h-5 w-5" />}
        />
        <KpiCard
          label="Active Venues"
          value={stats?.totalVenues ?? 0}
          hint={`Pending partner KYC: ${stats?.pendingKYC ?? 0}`}
          icon={<Building2 className="h-5 w-5" />}
        />
        <KpiCard
          label="Active Bookings"
          value={stats?.activeBookings ?? stats?.totalBookings ?? 0}
          hint={`Pending onboarding: ${stats?.pendingBusinesses ?? stats?.totalBusinesses ?? 0}`}
          icon={<CalendarCheck className="h-5 w-5" />}
        />
        <KpiCard
          label="Captured Volume"
          value={formatInr(finance?.totalCapturedVolume ?? finance?.grossVolume ?? 0)}
          hint={`Infra status: ${health?.status ?? 'LIVE'}`}
          icon={<Activity className="h-5 w-5" />}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900/70">
          <h2 className="mb-4 text-base font-bold">30-Day Gross Revenue Trend</h2>
          <div className="h-72">
            {trends.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No time-series data recorded in selected window yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} />
                  <Tooltip />
                  <Area type="monotone" dataKey="revenue" stroke="#10b981" fill="#10b98133" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
          <h2 className="mb-4 text-base font-bold">Runtime & Dependencies</h2>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <span className="flex items-center gap-2"><Database className="h-4 w-4 text-emerald-400" /> PostgreSQL</span>
              <StatusBadge status={health?.database?.connected ? 'HEALTHY' : 'DEGRADED'} />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <span className="flex items-center gap-2"><Server className="h-4 w-4 text-cyan-400" /> Redis Cache</span>
              <StatusBadge status={health?.redis?.connected ? 'HEALTHY' : 'DEGRADED'} />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <span>Node Runtime</span>
              <span className="font-mono text-xs text-slate-300">{health?.nodeVersion ?? 'v20'}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <span>Uptime</span>
              <span className="font-mono text-xs text-slate-300">{health?.uptimeSeconds ?? 0}s</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AnalyticsReportsPage() {
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/analytics/overview?preset=LAST_30_DAYS');
      setOverview(res);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const ov = overview?.overview ?? overview ?? {};
  const triggerCsvExport = async () => {
    setToast(null);
    try {
      const res = await apiRequest('/admin/analytics/exports/csv', {
        method: 'POST',
        body: JSON.stringify({ preset: 'LAST_30_DAYS' }),
      });
      setToast(
        typeof res === 'string'
          ? 'CSV analytics report generated cleanly.'
          : `Report job ready (${res?.reportJobId || 'completed'}).`,
      );
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  const chartData = [
    { name: 'Bookings', count: Number(ov?.totalBookings || 0) },
    { name: 'Venues', count: Number(ov?.totalVenues || 0) },
    { name: 'Customers', count: Number(ov?.totalCustomers || 0) },
  ];

  return (
    <div>
      <PageHeader
        title="Platform Analytics & Exports"
        subtitle="Booking funnel efficiency, revenue velocity, and RFC-4180 CSV/PDF exports"
        onRefresh={load}
        action={
          <button
            onClick={triggerCsvExport}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400"
          >
            <Download className="h-4 w-4" />
            Export CSV Report
          </button>
        }
      />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Gross Revenue" value={formatInr(ov?.grossPaymentVolume ?? ov?.grossRevenue ?? 0)} icon={<BarChart3 className="h-5 w-5" />} />
        <KpiCard label="Total Bookings" value={ov?.totalBookings ?? 0} icon={<CalendarCheck className="h-5 w-5" />} />
        <KpiCard label="Est. Platform Commission" value={formatInr(ov?.estimatedPlatformCommission ?? ov?.averageOrderValue ?? 0)} icon={<Activity className="h-5 w-5" />} />
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
        <h2 className="mb-4 text-base font-bold">Booking Conversion Distribution</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#64748b" />
              <YAxis stroke="#64748b" />
              <Tooltip />
              <Bar dataKey="count" fill="#10b981" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export function InfrastructurePage() {
  const [health, setHealth] = useState<any>(null);
  const [queues, setQueues] = useState<any>(null);
  const [dlq, setDlq] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [h, q, w] = await Promise.all([
        apiRequest('/admin/system/health'),
        apiRequest('/admin/queues/health').catch(() => null),
        apiRequest('/admin/webhooks/dlq').catch(() => ({ items: [] })),
      ]);
      setHealth(h);
      setQueues(q);
      setDlq(Array.isArray(w) ? w : w?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const retryQueue = async (queueName: string) => {
    try {
      await apiRequest(`/admin/queues/${queueName}/retry-failed`, { method: 'POST' });
      setToast(`Retried failed jobs in queue ${queueName}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  const queueEntries = queues?.queues ? Object.entries(queues.queues as Record<string, any>) : [];

  return (
    <div>
      <PageHeader
        title="Infrastructure, Queues & DLQ"
        subtitle="Monitor PostgreSQL connectivity, Redis Valkey state, BullMQ worker queues, and failed webhooks"
        onRefresh={load}
      />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="System Status" value={health?.status || 'UNKNOWN'} icon={<Server className="h-5 w-5" />} />
        <KpiCard label="Database" value={health?.database?.connected ? 'Connected' : 'Down'} icon={<Database className="h-5 w-5" />} />
        <KpiCard label="Webhook DLQ Items" value={dlq.length} icon={<ShieldAlert className="h-5 w-5" />} />
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
        <h2 className="mb-4 text-base font-bold">BullMQ Worker Queues</h2>
        {queueEntries.length === 0 ? (
          <p className="text-sm text-slate-500">Queue workers running in inline fallback or Redis disabled.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th className="py-2">Queue</th>
                  <th>Waiting</th>
                  <th>Active</th>
                  <th>Failed</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {queueEntries.map(([name, counts]) => (
                  <tr key={name}>
                    <td className="py-3 font-medium">{name}</td>
                    <td>{counts?.waiting ?? 0}</td>
                    <td>{counts?.active ?? 0}</td>
                    <td className="text-rose-400">{counts?.failed ?? 0}</td>
                    <td className="text-right">
                      <button
                        onClick={() => retryQueue(name)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs hover:bg-slate-800"
                      >
                        <RefreshCw className="h-3 w-3" /> Retry Failed
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
