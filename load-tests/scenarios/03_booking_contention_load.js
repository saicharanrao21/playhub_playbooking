import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';
import { config, getHeaders, thresholds } from '../config/env.js';

const successfulBookings = new Counter('successful_bookings_total');
const bookingConflicts = new Counter('booking_conflicts_total');

http.setResponseCallback(http.expectedStatuses({ min: 200, max: 299 }, 409));

export const options = {
  stages: [
    { duration: '10s', target: 20 }, // 20 VUs burst onto the exact same court slot
    { duration: '20s', target: 50 }, // 50 VUs race condition surge
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    ...thresholds,
    booking_conflicts_total: ['count>=0'],
  },
};

export function setup() {
  if (__ENV.SLOT_START_TIME && __ENV.SLOT_END_TIME) {
    return {
      startTime: __ENV.SLOT_START_TIME,
      endTime: __ENV.SLOT_END_TIME,
    };
  }

  const daysAhead = parseInt(__ENV.DAYS_AHEAD || '14', 10);
  const slotIndex = parseInt(__ENV.SLOT_INDEX || '0', 10);
  const targetDate = new Date();
  targetDate.setUTCDate(targetDate.getUTCDate() + daysAhead);
  const dateStr = targetDate.toISOString().slice(0, 10);

  const availRes = http.get(
    `${config.baseUrl}/facilities/${config.facilityId}/availability?date=${dateStr}`,
    { headers: getHeaders() },
  );

  if (availRes.status === 200) {
    const body = JSON.parse(availRes.body);
    const slots = body.slots || [];
    const chosen = slots[slotIndex] || slots[0];
    if (chosen && chosen.startTime && chosen.endTime) {
      return {
        startTime: chosen.startTime,
        endTime: chosen.endTime,
      };
    }
  }

  targetDate.setUTCHours(9, 0, 0, 0);
  const startTime = targetDate.toISOString();
  targetDate.setUTCHours(10, 0, 0, 0);
  return {
    startTime,
    endTime: targetDate.toISOString(),
  };
}

export default function (data) {
  const headers = getHeaders();
  const idempotencyKey = `idempotent_load_${Math.random().toString(36).substring(2, 10)}`;

  const payload = JSON.stringify({
    facilityId: config.facilityId,
    startTime: data.startTime,
    endTime: data.endTime,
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
