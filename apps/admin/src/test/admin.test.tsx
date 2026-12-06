import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { formatInr } from '../api/client';
import { StatusBadge, KpiCard } from '../components/UiPrimitives';
import { AdminLoginPage } from '../pages/LoginAndOverviewPages';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    error: null,
    login: vi.fn().mockResolvedValue(true),
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

describe('PlayHub Admin Console UI', () => {
  it('renders AdminLoginPage with PlayHub Admin branding and without customer booking UI', () => {
    render(
      <MemoryRouter>
        <AdminLoginPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('PlayHub Admin Console')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In to Admin Console/i })).toBeInTheDocument();
    expect(screen.queryByText(/Book Pro Turfs/i)).not.toBeInTheDocument();
  });

  it('formats INR currency and renders StatusBadge/KpiCard accurately', () => {
    expect(formatInr(12500)).toContain('12,500');
    render(
      <div>
        <StatusBadge status="HEALTHY" />
        <KpiCard label="Active Venues" value={42} icon={<span>V</span>} />
      </div>,
    );
    expect(screen.getByText('HEALTHY')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
  });
});
