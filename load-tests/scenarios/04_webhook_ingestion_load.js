import http from 'k6/http';
import crypto from 'k6/crypto';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { config, thresholds } from '../config/env.js';

const webhookAckTrend = new Trend('webhook_ack_duration');

export const options = {
  stages: [
    { duration: '20s', target: 50 },  // 50 VUs submitting payment webhooks
    { duration: '40s', target: 100 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    ...thresholds,
    webhook_ack_duration: ['p(95)<200'],
  },
};

export default function () {
  const eventId = `evt_load_${Math.random().toString(36).substring(2, 10)}`;
  const payload = JSON.stringify({
    id: eventId,
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: `pay_mock_${eventId}`,
          order_id: `order_mock_${eventId}`,
          amount: 100000,
        },
      },
    },
  });

  const signature = crypto.hmac('sha256', config.webhookSecret, payload, 'hex');

  const res = http.post(
    `${config.baseUrl}/webhooks/razorpay`,
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': signature,
        'x-request-id': `wh_load_${eventId}`,
      },
    },
  );

  webhookAckTrend.add(res.timings.duration);

  check(res, {
    'webhook ACK status is 200': (r) => r.status === 200,
    'webhook ACK duration < 200ms': (r) => r.timings.duration < 200,
  });

  sleep(0.2);
}
