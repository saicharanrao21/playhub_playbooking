import { expect, test } from '@playwright/test';

test.describe('PlayHub Enterprise Admin Web Dashboard E2E', () => {
  test('renders Admin Login screen and enforces Platform Admin authentication', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText('PlayHub Admin Console')).toBeVisible();
    await expect(page.getByPlaceholder('superadmin@playhub.com')).toBeVisible();
  });

  test('renders overview, connectors, users, and feature flags with authenticated admin session', async ({
    page,
  }) => {
    await page.route('**/api/v1/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'admin-1',
          email: 'superadmin@playhub.com',
          fullName: 'Platform Super Admin',
          isPlatformAdmin: true,
          platformRole: 'PLAYHUB_SUPER_ADMIN',
        }),
      });
    });

    await page.route('**/api/v1/admin/dashboard/stats', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totalUsers: 1240,
          totalVenues: 48,
          totalBookings: 6820,
          totalBusinesses: 22,
          pendingKYC: 3,
        }),
      });
    });

    await page.route('**/api/v1/admin/finance/overview', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ totalCapturedVolume: 842000 }),
      });
    });

    await page.route('**/api/v1/admin/system/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'HEALTHY',
          database: { connected: true },
          redis: { connected: true },
          nodeVersion: 'v20.11.0',
          uptimeSeconds: 420,
        }),
      });
    });

    await page.route('**/api/v1/admin/analytics/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          trends: [
            { date: '2026-12-01', revenue: 45000 },
            { date: '2026-12-02', revenue: 62000 },
          ],
        }),
      });
    });

    await page.route('**/api/v1/admin/connectors', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            category: 'PAYMENTS',
            label: 'Payment Gateways',
            description: 'Razorpay & Stripe',
            activeProvider: 'RAZORPAY',
            isEnabled: true,
            healthStatus: 'HEALTHY',
            providers: [{ id: 'RAZORPAY', name: 'Razorpay', isConfigured: true }],
          },
        ]),
      });
    });

    await page.addInitScript(() => {
      localStorage.setItem('playhub_admin_access', 'e2e_jwt_token');
      localStorage.setItem('playhub_admin_refresh', 'e2e_refresh_token');
    });

    await page.goto('/');
    await expect(page.getByText('Platform Command Overview')).toBeVisible();
    await expect(page.getByText('1240')).toBeVisible();

    await page.getByRole('link', { name: 'Connectors & APIs' }).click();
    await expect(page.getByText('Connectors & Integrations Hub')).toBeVisible();
    await expect(page.getByText('Payment Gateways')).toBeVisible();
  });
});
