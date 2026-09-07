import http from 'k6/http';
import { check, sleep } from 'k6';
import { config, getHeaders, thresholds } from '../config/env.js';

export const options = {
  stages: [
    { duration: '30s', target: 50 },  // Ramp up to 50 VUs
    { duration: '1m', target: 200 },  // Scale to 200 VUs
    { duration: '30s', target: 0 },   // Ramp down
  ],
  thresholds: thresholds,
};

export default function () {
  const headers = getHeaders();

  // 1. Nearby Venue Discovery (Haversine Bounding Box + Redis Cache)
  const nearbyRes = http.get(
    `${config.baseUrl}/discovery/venues/nearby?latitude=17.4401&longitude=78.3489&radius=10`,
    { headers },
  );
  check(nearbyRes, {
    'nearby venues status is 200': (r) => r.status === 200,
    'nearby response duration < 200ms': (r) => r.timings.duration < 200,
  });

  sleep(1);

  // 2. Intelligent Search Query ("cricket turf under 600")
  const searchRes = http.get(
    `${config.baseUrl}/search?q=cricket%20turf%20under%20600&latitude=17.4401&longitude=78.3489`,
    { headers },
  );
  check(searchRes, {
    'search status is 200': (r) => r.status === 200,
    'search returns items array': (r) => r.json().items !== undefined,
  });

  sleep(1);

  // 3. Contextual Recommendations
  const recRes = http.get(
    `${config.baseUrl}/recommendations?latitude=17.4401&longitude=78.3489`,
    { headers },
  );
  check(recRes, {
    'recommendations status is 200': (r) => r.status === 200,
  });

  sleep(2);
}
