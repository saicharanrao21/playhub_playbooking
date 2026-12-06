import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';

export function StatusBadge({ status }: { status?: string | null }) {
  const s = (status || 'UNKNOWN').toUpperCase();
  const styles: Record<string, string> = {
    ACTIVE: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    APPROVED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    CONFIRMED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    CAPTURED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    COMPLETED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    HEALTHY: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    PUBLISHED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    RESOLVED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    PENDING: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    PENDING_REVIEW: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    SUBMITTED: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    PROCESSING: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    OPEN: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    DEGRADED: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    SUSPENDED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    BANNED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    REJECTED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    FAILED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    CANCELLED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    UNCONFIGURED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    HIDDEN: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  };
  const cls = styles[s] || 'bg-slate-700/40 text-slate-300 border-slate-600/40';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {s.replace(/_/g, ' ')}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
  onRefresh,
  loading,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  onRefresh?: () => void;
  loading?: boolean;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">
        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        )}
        {action}
      </div>
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <div className="rounded-xl bg-emerald-500/10 p-2 text-emerald-500">{icon}</div>
      </div>
      <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</div>}
    </div>
  );
}

export function LoadingPanel({ message = 'Loading enterprise telemetry...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/50">
      <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
      <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{message}</p>
    </div>
  );
}

export function ErrorBanner({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{error}</span>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="rounded-lg bg-rose-500/20 px-3 py-1 font-medium hover:bg-rose-500/30">
          Retry
        </button>
      )}
    </div>
  );
}

export function SuccessToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">
      <CheckCircle2 className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 py-14 text-center dark:border-slate-700">
      <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">{title}</h3>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
    </div>
  );
}
