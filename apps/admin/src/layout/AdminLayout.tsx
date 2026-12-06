import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BadgePercent,
  BarChart3,
  Bell,
  Building2,
  CalendarCheck,
  CreditCard,
  Flag,
  Gavel,
  Globe2,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Menu,
  MessageSquareWarning,
  Moon,
  PlugZap,
  ScrollText,
  Settings,
  Shield,
  Sun,
  Trophy,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_GROUPS = [
  {
    title: 'Command Center',
    items: [
      { to: '/', label: 'Overview & KPIs', icon: LayoutDashboard, end: true },
      { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
      { to: '/infrastructure', label: 'Infra & Queues', icon: Activity },
    ],
  },
  {
    title: 'Marketplace & Supply',
    items: [
      { to: '/users', label: 'Customers & Users', icon: Users },
      { to: '/partners', label: 'Partners & KYC', icon: Building2 },
      { to: '/venues', label: 'Venues & Approvals', icon: MapPin },
      { to: '/sports', label: 'Sports & Categories', icon: Trophy },
      { to: '/reviews', label: 'Reviews Moderation', icon: MessageSquareWarning },
    ],
  },
  {
    title: 'Booking & Finance Ops',
    items: [
      { to: '/bookings', label: 'Bookings Oversight', icon: CalendarCheck },
      { to: '/payments', label: 'Payments', icon: CreditCard },
      { to: '/disputes', label: 'Refunds & Disputes', icon: Gavel },
      { to: '/finance', label: 'Settlements & Payouts', icon: Wallet },
      { to: '/commissions', label: 'Commissions', icon: BadgePercent },
    ],
  },
  {
    title: 'Growth & Support',
    items: [
      { to: '/coupons', label: 'Promotions & Coupons', icon: BadgePercent },
      { to: '/memberships', label: 'Memberships & Loyalty', icon: Award },
      { to: '/support', label: 'Support Tickets', icon: LifeBuoy },
      { to: '/notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    title: 'Governance & Platform',
    items: [
      { to: '/connectors', label: 'Connectors & APIs', icon: PlugZap },
      { to: '/rbac', label: 'Roles & Permissions', icon: Shield },
      { to: '/audit-logs', label: 'Audit Logs', icon: ScrollText },
      { to: '/feature-flags', label: 'Feature Flags', icon: Flag },
      { to: '/settings', label: 'System Settings', icon: Settings },
    ],
  },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dark, setDark] = useState(true);

  const toggleTheme = () => {
    const html = document.documentElement;
    if (dark) {
      html.classList.remove('dark');
      html.classList.add('light');
    } else {
      html.classList.add('dark');
      html.classList.remove('light');
    }
    setDark(!dark);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 dark:border-slate-800 dark:bg-slate-900 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
              <Globe2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-wide">PLAYHUB ADMIN</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Enterprise Console</div>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3 truncate text-xs text-slate-500 dark:text-slate-400">
            Signed in as <strong className="text-slate-800 dark:text-slate-200">{user?.email}</strong>
          </div>
          <button
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-sm font-semibold text-rose-400 hover:bg-rose-500/20"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-2 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
              {user?.platformRole || 'PLATFORM_ADMIN'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-xl border border-slate-200 p-2 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
