import React, { useEffect, useState } from 'react';
import { Check, MapPin, ShieldBan, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  EmptyState,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  SuccessToast,
} from '../components/UiPrimitives';

export function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (query.trim()) qs.set('q', query.trim());
      if (statusFilter) qs.set('status', statusFilter);
      qs.set('limit', '50');
      const res = await apiRequest(`/admin/users?${qs.toString()}`);
      setUsers(res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const setAccountStatus = async (userId: string, status: string) => {
    try {
      await apiRequest(`/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason: 'Admin console moderation action' }),
      });
      setToast(`Updated user status to ${status}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Customers & Users"
        subtitle="Manage player & partner accounts, verification flags, and account status"
        onRefresh={load}
      />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && load()}
          placeholder="Search email, name, or phone..."
          className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
          <option value="BANNED">BANNED</option>
        </select>
        <button onClick={load} className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950">
          Filter
        </button>
      </div>

      {loading ? (
        <LoadingPanel />
      ) : users.length === 0 ? (
        <EmptyState title="No users found" description="Try widening your search criteria." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
              <tr>
                <th className="p-4">User</th>
                <th>Role / Orgs</th>
                <th>Bookings</th>
                <th>Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-4">
                    <div className="font-semibold text-white">{u.fullName || 'Unnamed User'}</div>
                    <div className="text-xs text-slate-400">{u.email}</div>
                  </td>
                  <td className="text-xs">
                    {u.isPlatformAdmin ? (
                      <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-indigo-300">
                        {u.platformRole || 'PLATFORM_ADMIN'}
                      </span>
                    ) : u.memberships?.length ? (
                      `Partner (${u.memberships.length})`
                    ) : (
                      'Customer'
                    )}
                  </td>
                  <td>{u._count?.bookings ?? 0}</td>
                  <td><StatusBadge status={u.status} /></td>
                  <td className="p-4 text-right">
                    {u.status === 'ACTIVE' ? (
                      <button
                        onClick={() => setAccountStatus(u.id, 'SUSPENDED')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-2.5 py-1 text-xs text-rose-400 hover:bg-rose-500/15"
                      >
                        <ShieldBan className="h-3.5 w-3.5" /> Suspend
                      </button>
                    ) : (
                      <button
                        onClick={() => setAccountStatus(u.id, 'ACTIVE')}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 px-2.5 py-1 text-xs text-emerald-400 hover:bg-emerald-500/15"
                      >
                        <Check className="h-3.5 w-3.5" /> Activate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function PartnersKycPage() {
  const [partners, setPartners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/partners?limit=50');
      setPartners(res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const reviewPartner = async (id: string, kycStatus: 'APPROVED' | 'REJECTED') => {
    try {
      await apiRequest(`/admin/partners/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ kycStatus, notes: `Reviewed in Enterprise Console (${kycStatus})` }),
      });
      setToast(`Partner KYC marked as ${kycStatus}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader
        title="Partners & KYC Approval Queue"
        subtitle="Inspect PAN, GSTIN, settlement bank details, and approve multi-venue partner onboarding"
        onRefresh={load}
      />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
            <tr>
              <th className="p-4">Organization</th>
              <th>Owner Contact</th>
              <th>PAN / Bank</th>
              <th>KYC Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {partners.map((p) => {
              const owner = p.memberships?.[0]?.user;
              return (
                <tr key={p.id}>
                  <td className="p-4">
                    <div className="font-semibold text-white">{p.name}</div>
                    <div className="text-xs text-slate-400">Slug: {p.slug}</div>
                  </td>
                  <td className="text-xs">{owner?.email || 'No linked owner'}</td>
                  <td className="text-xs font-mono">
                    {p.panNumber || 'No PAN'} • {p.ifscCode || 'No IFSC'}
                  </td>
                  <td><StatusBadge status={p.kycStatus} /></td>
                  <td className="space-x-2 p-4 text-right">
                    <button
                      onClick={() => reviewPartner(p.id, 'APPROVED')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/30"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => reviewPartner(p.id, 'REJECTED')}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-semibold text-rose-400 hover:bg-rose-500/30"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function VenuesModerationPage() {
  const [venues, setVenues] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/venues?limit=50');
      setVenues(res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateVenueStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/admin/venues/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setToast(`Venue status set to ${status}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const batchGeocode = async () => {
    try {
      const res = await apiRequest('/admin/venues/batch-geocode', { method: 'POST' });
      setToast(`Geocoded ${res.updatedCount ?? 0} of ${res.total ?? 0} venues cleanly.`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader
        title="Venues & Discovery Moderation"
        subtitle="Approve active sports venues, audit ratings, and trigger spatial coordinate geocoding"
        onRefresh={load}
        action={
          <button
            onClick={batchGeocode}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-sm font-semibold text-emerald-400 hover:bg-emerald-500/25"
          >
            <MapPin className="h-4 w-4" /> Batch Geocode Missing Coords
          </button>
        }
      />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
            <tr>
              <th className="p-4">Venue</th>
              <th>Organization</th>
              <th>Courts / Rating</th>
              <th>Status</th>
              <th className="p-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {venues.map((v) => (
              <tr key={v.id}>
                <td className="p-4">
                  <div className="font-semibold text-white">{v.name}</div>
                  <div className="text-xs text-slate-400">{v.address}, {v.city}</div>
                </td>
                <td className="text-xs">{v.business?.organization?.name || 'Partner'}</td>
                <td className="text-xs">{v._count?.facilities ?? 0} courts • ★ {Number(v.averageRating || 0).toFixed(1)}</td>
                <td><StatusBadge status={v.status} /></td>
                <td className="space-x-2 p-4 text-right">
                  <button
                    onClick={() => updateVenueStatus(v.id, 'ACTIVE')}
                    className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-400"
                  >
                    Activate
                  </button>
                  <button
                    onClick={() => updateVenueStatus(v.id, 'SUSPENDED')}
                    className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-400"
                  >
                    Suspend
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SportsCategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/categories');
      setCategories(Array.isArray(res) ? res : res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await apiRequest('/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          slug: name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: `${name.trim()} sports venues and facilities`,
        }),
      });
      setName('');
      setToast('Sport category created');
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Sports & Categories" subtitle="Manage marketplace sports taxonomy" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      <form onSubmit={createCategory} className="mb-6 flex gap-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add category (e.g. Pickleball, Padel)"
          className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm"
        />
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950">
          <Sparkles className="h-4 w-4" /> Add Sport
        </button>
      </form>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {categories.map((c) => (
          <div key={c.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="font-bold text-white">{c.name}</div>
            <div className="mt-1 text-xs text-slate-400">Slug: {c.slug}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReviewsModerationPage() {
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/reviews');
      setReviews(res?.items || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const moderate = async (id: string, status: 'PUBLISHED' | 'FLAGGED' | 'HIDDEN') => {
    try {
      await apiRequest(`/admin/reviews/${id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({ status, moderationNotes: `Admin moderation: ${status}` }),
      });
      setToast(`Review set to ${status} and venue rating recomputed`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <LoadingPanel />;

  return (
    <div>
      <PageHeader title="Customer Reviews Moderation" subtitle="Moderate player reviews and auto-recompute venue ratings" onRefresh={load} />
      {error && <ErrorBanner error={error} />}
      <SuccessToast message={toast} />

      {reviews.length === 0 ? (
        <EmptyState title="No customer reviews yet" description="Reviews submitted on customer app appear here." />
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{r.venue?.name || 'Venue'}</span>
                  <span className="text-amber-400">★ {r.rating}.0</span>
                  <StatusBadge status={r.status} />
                </div>
                <p className="mt-1 text-sm text-slate-300">{r.comment || 'No comment text'}</p>
                <p className="mt-1 text-xs text-slate-500">By {r.user?.email}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => moderate(r.id, 'PUBLISHED')} className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-400">
                  Publish
                </button>
                <button onClick={() => moderate(r.id, 'HIDDEN')} className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-400">
                  Hide
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
