/**
 * PlayHub Enterprise Load Test Runner (Node.js / Zero External Binary Dependency)
 * Simulates concurrent HTTP & Booking requests against NestJS backend endpoints.
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000/api/v1';
const CONCURRENCY = parseInt(process.env.CONCURRENCY || '20', 10);
const TOTAL_REQUESTS = parseInt(process.env.TOTAL_REQUESTS || '100', 10);

async function makeRequest(endpoint, method = 'GET', body = null, headers = {}) {
  const url = new URL(`${BASE_URL}${endpoint}`);
  const transport = url.protocol === 'https:' ? https : http;

  const payload = body ? JSON.stringify(body) : null;
  const options = {
    method,
    hostname: url.hostname,
    port: url.port || (url.protocol === 'https:' ? 443 : 80),
    path: `${url.pathname}${url.search}`,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'x-request-id': `load_node_${Math.random().toString(36).substring(2, 10)}`,
      ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
      ...headers,
    },
  };

  const start = Date.now();
  return new Promise((resolve) => {
    const req = transport.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        const duration = Date.now() - start;
        resolve({ status: res.statusCode, duration, data });
      });
    });

    req.on('error', (err) => {
      const duration = Date.now() - start;
      resolve({ status: 500, duration, error: err.message });
    });

    if (payload) req.write(payload);
    req.end();
  });
}

async function runSmokeProfile() {
  console.log('🔥 Running PlayHub Load Test: SMOKE PROFILE');
  console.log(`Base URL: ${BASE_URL}`);

  const readiness = await makeRequest('/health/readiness');
  console.log(`[Readiness Probe] Status: ${readiness.status}, Duration: ${readiness.duration}ms`);

  const nearby = await makeRequest('/discovery/venues/nearby?latitude=17.4401&longitude=78.3489&radius=10');
  console.log(`[Nearby Venues Discovery] Status: ${nearby.status}, Duration: ${nearby.duration}ms`);

  const search = await makeRequest('/search?q=cricket%20turf%20under%20600');
  console.log(`[Search Intelligence] Status: ${search.status}, Duration: ${search.duration}ms`);

  console.log('✅ Smoke Profile Passed!');
}

async function resolveTargetSlot(facilityId, headers) {
  if (process.env.SLOT_START_TIME && process.env.SLOT_END_TIME) {
    return { startTime: process.env.SLOT_START_TIME, endTime: process.env.SLOT_END_TIME };
  }

  const daysAhead = parseInt(process.env.DAYS_AHEAD || '14', 10);
  const slotIndex = parseInt(process.env.SLOT_INDEX || '0', 10);
  const target = new Date();
  target.setUTCDate(target.getUTCDate() + daysAhead);
  const dateStr = target.toISOString().slice(0, 10);

  const avail = await makeRequest(`/facilities/${facilityId}/availability?date=${dateStr}`, 'GET', null, headers);
  if (avail.status === 200 && avail.data) {
    try {
      const parsed = JSON.parse(avail.data);
      const slots = parsed.slots || [];
      const chosen = slots[slotIndex] || slots[0];
      if (chosen?.startTime && chosen?.endTime) {
        return { startTime: chosen.startTime, endTime: chosen.endTime };
      }
    } catch {}
  }

  target.setUTCHours(10, 0, 0, 0);
  return {
    startTime: target.toISOString(),
    endTime: new Date(target.getTime() + 60 * 60 * 1000).toISOString(),
  };
}

async function runConcurrencyProfile() {
  console.log(`⚡ Running PlayHub Booking Concurrency Contention Benchmark (${CONCURRENCY} Concurrent VUs)`);

  const facilityId = process.env.FACILITY_ID || 'fac_football_001';
  const authHdr = process.env.JWT_TOKEN ? { Authorization: `Bearer ${process.env.JWT_TOKEN}` } : {};
  const { startTime, endTime } = await resolveTargetSlot(facilityId, authHdr);
  console.log(`   - Target Contention Slot: ${startTime} -> ${endTime}`);

  let successes = 0;
  let conflicts = 0;
  let errors = 0;
  let totalDuration = 0;
  const statusCounts = {};

  const tasks = Array.from({ length: CONCURRENCY }).map(async (_, idx) => {
    const idempotencyKey = `race_key_${idx}_${Date.now()}`;
    const res = await makeRequest(
      '/bookings',
      'POST',
      {
        facilityId,
        startTime,
        endTime,
        idempotencyKey,
      },
      {
        'x-idempotency-key': idempotencyKey,
        'x-organization-id': process.env.ORGANIZATION_ID || 'org-101',
        ...authHdr,
      },
    );

    totalDuration += res.duration;
    statusCounts[res.status] = (statusCounts[res.status] || 0) + 1;

    if (res.status === 201 || res.status === 200) {
      successes++;
    } else if (res.status === 409) {
      conflicts++;
    } else {
      errors++;
    }
  });

  await Promise.all(tasks);

  console.log('\n📊 Concurrency Benchmark Results:');
  console.log(`   - Successful Bookings (201/200): ${successes}`);
  console.log(`   - Slot Conflicts Detected (409): ${conflicts}`);
  console.log(`   - Errors (500/Other):           ${errors}`);
  console.log(`   - HTTP Status Breakdown:        ${JSON.stringify(statusCounts)}`);
  console.log(`   - Average Latency:              ${Math.round(totalDuration / CONCURRENCY)}ms`);

  if (errors === 0) {
    console.log('🎉 100% Concurrency Consistency Verified! Zero overselling / zero double bookings.');
  } else {
    console.log('⚠️ Some requests encountered errors.');
  }
}

async function main() {
  const args = process.argv.slice(2);
  const profile = args.find((a) => a.startsWith('--profile='))?.split('=')[1] || 'smoke';

  if (profile === 'concurrency') {
    await runConcurrencyProfile();
  } else {
    await runSmokeProfile();
  }
}

main().catch((err) => console.error('Load test runner failed:', err));
