import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';
import { config, getHeaders, thresholds } from '../config/env.js';

const successfulBookings = new Counter('successful_bookings_total');
const bookingConflicts = new Counter('booking_conflicts_total');

export const options = {
  stages: [
    { duration: '10s', target: 20 }, // 20 VUs burst onto the exact same court slot
    { duration: '20s', target: 50 }, // 50 VUs race condition surge
    { duration: '10s', target: 0 },
  ],
  thresholds: thresholds,
};

export default function () {
  const headers = getHeaders();
  const idempotencyKey = `idempotent_load_${Math.random().toString(36).substring(2, 10)}`;

  // Fixed slot window: Tomorrow 18:00 - 19:00 (Prime Hour)
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(18, 0, 0, 0);
  const startTime = tomorrow.toISOString();

  tomorrow.setHours(19, 0, 0, 0);
  const endTime = tomorrow.toISOString();

  const payload = JSON.stringify({
    facilityId: config.facilityId,
    startTime,
    endTime,
    idempotencyKey,
  });

  const res = http.post(
    `${config.baseUrl}/bookings`,
    payload,
    {
      headers: {
        ...headers,
        'x-idempotency-key': idempotencyKey,
      },
    },
  );

  if (res.status === 201 || res.status === 200) {
    successfulBookings.add(1);
  } else if (res.status === 409) {
    bookingConflicts.add(1);
  }

  check(res, {
    'booking creation result is 201 or 409': (r) => r.status === 201 || r.status === 200 || r.status === 409,
    'booking response latency < 800ms': (r) => r.timings.duration < 800,
  });

  sleep(0.5);
}
