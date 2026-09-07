import http from 'k6/http';
import { check, sleep } from 'k6';
import { config, getHeaders, thresholds } from '../config/env.js';

export const options = {
  stages: [
    { duration: '30s', target: 50 },
    { duration: '1m', target: 150 },
    { duration: '30s', target: 0 },
  ],
  thresholds: thresholds,
};

export default function () {
  const headers = getHeaders();
  const dateStr = new Date().toISOString().split('T')[0];

  // Exercises Court Availability Engine & Slot Calculations
  const res = http.get(
    `${config.baseUrl}/facilities/${config.facilityId}/availability?date=${dateStr}`,
    { headers },
  );

  check(res, {
    'availability status is 200': (r) => r.status === 200,
    'availability duration < 150ms': (r) => r.timings.duration < 150,
  });

  sleep(1);
}
