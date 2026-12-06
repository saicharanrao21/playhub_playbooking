import { isCorsOriginAllowed, parseCorsOrigins } from './cors.util';

describe('cors.util', () => {
  it('parses comma-separated origins ignoring whitespace and empty entries', () => {
    expect(parseCorsOrigins(' https://a.com , , * ')).toEqual(['https://a.com', '*']);
  });

  it('allows any origin when CORS_ORIGINS includes wildcard * in production', () => {
    expect(isCorsOriginAllowed('http://127.0.0.1:4173', '*', 'production')).toBe(true);
    expect(isCorsOriginAllowed('https://admin.playhub.com', 'https://app.playhub.com, *', 'production')).toBe(true);
  });

  it('allows only listed origins in production when wildcard is absent', () => {
    expect(isCorsOriginAllowed('https://admin.playhub.com', 'https://admin.playhub.com', 'production')).toBe(true);
    expect(isCorsOriginAllowed('https://evil.example', 'https://admin.playhub.com', 'production')).toBe(false);
  });

  it('allows missing Origin header for native mobile and server clients', () => {
    expect(isCorsOriginAllowed(undefined, 'https://admin.playhub.com', 'production')).toBe(true);
  });

  it('allows dev origins outside production', () => {
    expect(isCorsOriginAllowed('http://localhost:5173', '', 'development')).toBe(true);
  });
});
