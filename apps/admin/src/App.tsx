import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminLayout } from './layout/AdminLayout';
import { LoadingPanel } from './components/UiPrimitives';
import {
  AdminLoginPage,
  AnalyticsReportsPage,
  DashboardOverviewPage,
  InfrastructurePage,
} from './pages/LoginAndOverviewPages';
import {
  PartnersKycPage,
  ReviewsModerationPage,
  SportsCategoriesPage,
  UsersPage,
  VenuesModerationPage,
} from './pages/MarketplacePages';
import {
  BookingsOversightPage,
  CommissionsPage,
  DisputesPage,
  PaymentsPage,
  SettlementsPayoutsPage,
} from './pages/FinanceAndBookingsPages';
import {
  AuditLogsPage,
  ConnectorsPage,
  CouponsPage,
  FeatureFlagsPage,
  MembershipsLoyaltyPage,
  NotificationsBroadcastPage,
  RbacRolesPage,
  SupportTicketsPage,
  SystemSettingsPage,
} from './pages/GovernanceAndGrowthPages';

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
        <div className="w-full max-w-md">
          <LoadingPanel message="Verifying platform admin session..." />
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <AdminLayout />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AdminLoginPage />} />
          <Route element={<ProtectedRoutes />}>
            <Route path="/" element={<DashboardOverviewPage />} />
            <Route path="/analytics" element={<AnalyticsReportsPage />} />
            <Route path="/infrastructure" element={<InfrastructurePage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/partners" element={<PartnersKycPage />} />
            <Route path="/venues" element={<VenuesModerationPage />} />
            <Route path="/sports" element={<SportsCategoriesPage />} />
            <Route path="/reviews" element={<ReviewsModerationPage />} />
            <Route path="/bookings" element={<BookingsOversightPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/disputes" element={<DisputesPage />} />
            <Route path="/finance" element={<SettlementsPayoutsPage />} />
            <Route path="/commissions" element={<CommissionsPage />} />
            <Route path="/coupons" element={<CouponsPage />} />
            <Route path="/memberships" element={<MembershipsLoyaltyPage />} />
            <Route path="/support" element={<SupportTicketsPage />} />
            <Route path="/notifications" element={<NotificationsBroadcastPage />} />
            <Route path="/connectors" element={<ConnectorsPage />} />
            <Route path="/rbac" element={<RbacRolesPage />} />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/feature-flags" element={<FeatureFlagsPage />} />
            <Route path="/settings" element={<SystemSettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
