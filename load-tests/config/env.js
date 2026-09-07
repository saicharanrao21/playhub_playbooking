/**
 * PlayHub Enterprise Load Testing Configuration
 */

export const config = {
  baseUrl: __ENV.BASE_URL || 'http://localhost:3000/api/v1',
  organizationId: __ENV.ORGANIZATION_ID || 'test-org-101',
  facilityId: __ENV.FACILITY_ID || 'test-facility-101',
  venueId: __ENV.VENUE_ID || 'test-venue-101',
  jwtToken: __ENV.JWT_TOKEN || 'mock_jwt_token_for_load_test',
};

export const thresholds = {
  // HTTP SLA Thresholds
  http_req_duration: ['p(95)<300', 'p(99)<800'], // p95 < 300ms, p99 < 800ms
  http_req_failed: ['rate<0.01'],               // Error rate < 1%

  // Custom Business Metric Thresholds
  booking_conflicts_total: ['count>=0'],
  webhook_ack_duration: ['p(95)<200'],          // Webhook ACK < 200ms
};

export function getHeaders(token = config.jwtToken, orgId = config.organizationId) {
  return {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Authorization': `Bearer ${token}`,
    'x-organization-id': orgId,
    'x-request-id': `load_${Math.random().toString(36).substring(2, 10)}`,
  };
}
