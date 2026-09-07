import http from 'k6/http';
import { check, sleep } from 'k6';
import { config, getHeaders } from '../config/env.js';

export const options = {
  vus: 5,
  duration: '15s',
  thresholds: {
    http_req_duration: ['p(95)<300'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const headers = getHeaders();

  const res = http.get(`${config.baseUrl}/health/readiness`, { headers });
  check(res, {
    'readiness probe status is 200': (r) => r.status === 200,
  });

  const nearbyRes = http.get(`${config.baseUrl}/discovery/venues/nearby?latitude=17.4401&longitude=78.3489`, { headers });
  check(nearbyRes, {
    'nearby venues status is 200': (r) => r.status === 200,
  });

  sleep(1);
}
