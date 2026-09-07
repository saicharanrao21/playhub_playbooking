import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';
import { config, getHeaders, thresholds } from '../config/env.js';

const successfulBookings = new Counter('successful_bookings_total');
const bookingConflicts = new Counter('booking_conflicts_total');
const bookingDuration = new Trend('booking_transaction_duration');

export const options = {
  stages: [
    { duration: '30s', target: 500 },    // Ramp up to 500 VUs
    { duration: '1m',  target: 2000 },   // Ramp up to 2000 VUs
    { duration: '1m',  target: 5000 },   // Ramp up to 5000 VUs
    { duration: '30s', target: 10000 },  // 10,000 Concurrent Booking Attempt Surge
    { duration: '1m',  target: 10000 },  // Sustained 10K Peak
    { duration: '30s', target: 0 },      // Ramp down
  ],
  thresholds: thresholds,
};

export default function () {
  const headers = getHeaders();
  const idempotencyKey = `idempotent_10k_${Math.random().toString(36).substring(2, 10)}`;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(18, 0, 0, 0);

  const payload = JSON.stringify({
    startTime: tomorrow.toISOString(),
    endTime: new Date(tomorrow.getTime() + 60 * 60 * 1000).toISOString(),
    idempotencyKey,
  });

  const startTime = Date.now();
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

  const duration = Date.now() - startTime;
  bookingDuration.add(duration);

  if (res.status === 201 || res.status === 200) {
    successfulBookings.add(1);
  } else if (res.status === 409) {
    bookingConflicts.add(1);
  }

  check(res, {
    'status is 200, 201 or 409': (r) => r.status === 201 || r.status === 200 || r.status === 409,
    'transaction duration < 800ms': (r) => r.timings.duration < 800,
  });

  sleep(0.5);
}
