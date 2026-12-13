import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AIOS_BRIDGE_PREFIX,
  AIOS_BRIDGE_TIMEOUT_MS,
  AIOS_SAME_ORIGIN_PROXY_PREFIX,
  AIOS_UNKNOWN_DISPLAY_TOKEN,
  AIOS_WORK_STATUS_ENUM,
  LiveBridgeAiosAdapter,
  MockAiosAdapter,
  UI_ACTION_CONTRACTS,
  classifyTableDisplayState,
  containsRawSql,
  evaluateDataFreshness,
  formatTruthMetric,
  hasClientGeneratedWorkId,
  makeTruthMetric,
  normalizeBridgeBaseUrl,
  normalizeWorkStatus,
  shouldDefaultToLiveMode,
  shouldUseSameOriginProxy,
} from './aiosAdapter';

test('TruthGuard: UNKNOWN != 0 and null/NaN metrics always display as em-dash token', () => {
  const unknownNull = makeTruthMetric(null, 'VERIFIED', 'aios_db');
  assert.equal(unknownNull.value, null);
  assert.equal(unknownNull.truth_state, 'UNKNOWN');
  assert.equal(formatTruthMetric(unknownNull), AIOS_UNKNOWN_DISPLAY_TOKEN);

  const nanMetric = makeTruthMetric(Number.NaN, 'MOCK', 'mock');
  assert.equal(nanMetric.value, null);
  assert.equal(formatTruthMetric(nanMetric), '—');

  const verifiedZero = makeTruthMetric(0, 'VERIFIED', 'aios_db');
  assert.equal(verifiedZero.value, 0);
  assert.equal(verifiedZero.truth_state, 'VERIFIED');
  assert.equal(formatTruthMetric(verifiedZero), '0');
});

test('TruthGuard: EMPTY (verified 0 rows) is strictly distinct from UNKNOWN (missing/offline data)', () => {
  const verifiedEmpty = classifyTableDisplayState([], 'VERIFIED');
  assert.equal(verifiedEmpty.kind, 'VERIFIED_EMPTY');
  assert.equal(verifiedEmpty.count, 0);
  assert.match(verifiedEmpty.labelVi, /Không có bản ghi/);

  const unknownTable = classifyTableDisplayState([], 'UNKNOWN');
  assert.equal(unknownTable.kind, 'UNKNOWN_DATA');
  assert.equal(unknownTable.count, null);
  assert.match(unknownTable.labelVi, /UNKNOWN/);

  const errorTable = classifyTableDisplayState(null, 'ERROR');
  assert.equal(errorTable.kind, 'ERROR_DATA');
  assert.equal(errorTable.count, null);
});

test('TruthGuard: UNKNOWN != PASS for Data Freshness SLA & strict 8-state Work Status Enum', () => {
  assert.equal(AIOS_WORK_STATUS_ENUM.length, 8);
  assert.equal(normalizeWorkStatus('HOLD_PENDING'), 'HOLD');
  assert.equal(normalizeWorkStatus('RUNNING'), 'IN_PROCESS');
  assert.equal(normalizeWorkStatus('UNKNOWN_GARBAGE'), 'UNKNOWN');
  assert.equal(normalizeWorkStatus(null), 'UNKNOWN');

  const unknownFresh = evaluateDataFreshness(null, 300, 'UNKNOWN');
  assert.equal(unknownFresh.state, 'UNKNOWN');
  assert.equal(unknownFresh.isOnTime, null);

  const now = Date.parse('2026-12-07T08:00:00Z');
  const onTime = evaluateDataFreshness('2026-12-07T07:59:30Z', 300, 'VERIFIED', now);
  assert.equal(onTime.state, 'ON_TIME');
  assert.equal(onTime.isOnTime, true);
  assert.equal(onTime.ageSeconds, 30);

  const stale = evaluateDataFreshness('2026-12-07T07:40:00Z', 300, 'VERIFIED', now);
  assert.equal(stale.state, 'STALE');
  assert.equal(stale.isOnTime, false);
});

test('MockAiosAdapter returns standardized MOCK envelope and enforces requires_sovereign_approval', async () => {
  const mock = new MockAiosAdapter();
  const snap = await mock.getOverviewSnapshot();
  assert.equal(snap.ok, true);
  assert.equal(snap.source, 'mock');
  assert.equal(snap.truth_state, 'MOCK');
  assert.ok(snap.data && snap.data.counts.totalWorks === 170);

  const blocked = await mock.actDecisionVerdict({
    decision_id: 'DEC-001',
    verdict: 'APPROVE',
    sovereign_confirmed: false,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.data?.blocked_reason, 'SOVEREIGN_APPROVAL_REQUIRED');

  const executed = await mock.actDecisionVerdict({
    decision_id: 'DEC-001',
    verdict: 'APPROVE',
    sovereign_confirmed: true,
  });
  assert.equal(executed.ok, true);
  assert.equal(executed.data?.executed, true);
  // Executed != Verified != Accepted in MOCK mode
  assert.equal(executed.data?.verified, false);
  assert.equal(executed.data?.accepted, false);
});

test('LiveBridgeAiosAdapter safely falls back on READ when offline but strictly blocks WRITE (READ_ONLY_FALLBACK)', async () => {
  const failingFetch = (async () => {
    throw new Error('ECONNREFUSED');
  }) as unknown as typeof fetch;

  const live = new LiveBridgeAiosAdapter({
    baseUrl: 'http://127.0.0.1:8001',
    fetchImpl: failingFetch,
    timeoutMs: 100,
  });

  // Read safely falls back to MOCK with error notice
  const readEnv = await live.listDecisions();
  assert.equal(readEnv.source, 'mock');
  assert.equal(readEnv.truth_state, 'MOCK');
  assert.ok(Array.isArray(readEnv.data) && readEnv.data.length > 0);
  assert.ok(readEnv.error);

  // Write MUST NOT fake success when offline
  const writeEnv = await live.actCreateProject({
    code: 'TEST-01',
    name: 'Live Test Project',
  });
  assert.equal(writeEnv.ok, false);
  assert.equal(writeEnv.source, 'unknown');
  assert.equal(writeEnv.data?.executed, false);
  assert.equal(writeEnv.data?.blocked_reason, 'READ_ONLY_FALLBACK');

  // Self-health report highlights SICK buttons & SICK pipeline steps when LIVE bridge is offline
  const report = await live.runSelfDiagnostics(300);
  assert.equal(report.bridge_reachable, false);
  assert.ok(report.sick_count > 0);
  assert.equal(report.button_probes.length, UI_ACTION_CONTRACTS.length);
  assert.ok(report.workflow_pipelines.some((p) => p.overall_health === 'SICK'));
});

test('LiveBridgeAiosAdapter sends proper headers/prefix and guards against raw SQL and client WRK-* IDs', async () => {
  assert.equal(containsRawSql({ query: 'SELECT * FROM works' }), true);
  assert.equal(containsRawSql({ title: 'Create dashboard widget' }), false);
  assert.equal(hasClientGeneratedWorkId({ work_id: 'WRK-FAKE-001' }), true);
  assert.equal(hasClientGeneratedWorkId({ title: 'Normal task' }), false);

  let capturedUrl = '';
  let capturedHeaders: Record<string, string> = {};

  const okFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
    return new Response(
      JSON.stringify({
        ok: true,
        source: 'aios_db',
        truth_state: 'VERIFIED',
        updated_at_utc: '2026-12-07T08:00:00Z',
        data: {
          bridge_version: '2.0.0',
          db_path: 'AIOS.db',
          db_wal_mode: true,
          read_only_fallback: false,
          active_locks: 0,
          pending_ron_t4: 9,
          server_time_utc: '2026-12-07T08:00:00Z',
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const live = new LiveBridgeAiosAdapter({
    baseUrl: 'http://127.0.0.1:8001',
    apiKey: 'demo-key-123',
    bearerToken: 'tok-xyz',
    fetchImpl: okFetch,
  });

  const health = await live.getHealth();
  assert.equal(health.ok, true);
  assert.equal(health.source, 'aios_db');
  assert.equal(health.truth_state, 'VERIFIED');
  assert.equal(capturedUrl, `http://127.0.0.1:8001${AIOS_BRIDGE_PREFIX}/health`);
  assert.equal(capturedHeaders['X-API-Key'], 'demo-key-123');
  assert.equal(capturedHeaders['Authorization'], 'Bearer tok-xyz');
});

test('LiveBridgeAiosAdapter uses 15000ms default timeout, normalizes URLs, retries GET once on timeout, and never retries POST', async () => {
  assert.equal(AIOS_BRIDGE_TIMEOUT_MS, 15000);
  assert.equal(
    normalizeBridgeBaseUrl('  https://ronaios.tailf358c7.ts.net/  '),
    'https://ronaios.tailf358c7.ts.net'
  );
  assert.equal(
    normalizeBridgeBaseUrl('https://ronaios.tailf358c7.ts.net/api/v2/aios-adapter/health'),
    'https://ronaios.tailf358c7.ts.net'
  );
  assert.equal(
    normalizeBridgeBaseUrl('https://ronaios.tailf358c7.ts.net/api/v2/aios-adapter'),
    'https://ronaios.tailf358c7.ts.net'
  );

  // Simulate cold Tailscale TLS timeout on attempt 1, then warm 200 OK on attempt 2
  let getAttempts = 0;
  let capturedMode: RequestMode | undefined;
  let capturedCredentials: RequestCredentials | undefined;
  const retryFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    getAttempts += 1;
    capturedMode = init?.mode;
    capturedCredentials = init?.credentials;
    if (getAttempts === 1) {
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    return new Response(
      JSON.stringify({
        ok: true,
        source: 'aios_db',
        truth_state: 'VERIFIED',
        updated_at_utc: '2026-12-07T10:06:41Z',
        data: {
          bridge_version: '3.0-adapter-v2',
          db_path: 'AIOS.db',
          db_wal_mode: true,
          read_only_fallback: false,
          active_locks: 0,
          pending_ron_t4: 9,
          server_time_utc: '2026-12-07T10:06:41Z',
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const liveRetry = new LiveBridgeAiosAdapter({
    baseUrl: 'https://ronaios.tailf358c7.ts.net/api/v2/aios-adapter/health',
    fetchImpl: retryFetch,
    timeoutMs: 250,
  });

  const health = await liveRetry.getHealth();
  assert.equal(getAttempts, 2);
  assert.equal(health.ok, true);
  assert.equal(health.source, 'aios_db');
  assert.equal(health.data?.bridge_version, '3.0-adapter-v2');
  assert.equal(capturedMode, 'cors');
  assert.equal(capturedCredentials, 'omit');

  // POST mutations MUST NOT auto-retry on timeout (preserve idempotency)
  let postAttempts = 0;
  const postTimeoutFetch = (async () => {
    postAttempts += 1;
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    throw abortErr;
  }) as unknown as typeof fetch;

  const livePost = new LiveBridgeAiosAdapter({
    baseUrl: 'https://ronaios.tailf358c7.ts.net',
    fetchImpl: postTimeoutFetch,
    timeoutMs: 250,
  });

  const writeRes = await livePost.actCreateProject({ code: 'P1', name: 'Test' });
  assert.equal(postAttempts, 1);
  assert.equal(writeRes.ok, false);
  assert.equal(writeRes.data?.blocked_reason, 'READ_ONLY_FALLBACK');
});

test('LiveBridgeAiosAdapter routes HTTPS Preview traffic via same-origin /api/aios-proxy/* with X-AIOS-Target-URL', async () => {
  assert.equal(
    shouldUseSameOriginProxy({ protocol: 'https:', hostname: 'ais-dev-abc.asia-northeast1.run.app' }),
    true
  );
  assert.equal(shouldUseSameOriginProxy({ protocol: 'http:', hostname: 'localhost' }), false);
  assert.equal(shouldUseSameOriginProxy({ protocol: 'https:', hostname: '127.0.0.1' }), false);

  let proxyUrl = '';
  let proxyHeaders: Record<string, string> = {};
  let proxyCredentials: RequestCredentials | undefined;

  const proxyFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    proxyUrl = String(url);
    proxyHeaders = (init?.headers ?? {}) as Record<string, string>;
    proxyCredentials = init?.credentials;
    return new Response(
      JSON.stringify({
        ok: true,
        source: 'aios_db',
        truth_state: 'VERIFIED',
        updated_at_utc: '2026-12-07T10:25:00Z',
        data: { bridge_version: '3.0-adapter-v2', db_wal_mode: true },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const previewAdapter = new LiveBridgeAiosAdapter({
    baseUrl: 'https://ronaios.tailf358c7.ts.net',
    apiKey: 'secret-k',
    bearerToken: 'tok-1',
    useSameOriginProxy: true,
    fetchImpl: proxyFetch,
  });

  const res = await previewAdapter.getHealth();
  assert.equal(res.ok, true);
  assert.equal(res.source, 'aios_db');
  assert.equal(proxyUrl, `${AIOS_SAME_ORIGIN_PROXY_PREFIX}/health`);
  assert.equal(proxyHeaders['X-AIOS-Target-URL'], 'https://ronaios.tailf358c7.ts.net');
  assert.equal(proxyHeaders['X-API-Key'], 'secret-k');
  assert.equal(proxyHeaders['Authorization'], 'Bearer tok-1');
  assert.equal(proxyCredentials, 'same-origin');
});

test('LiveBridgeAiosAdapter fetchLiveSnapshotBundle hydrates real AIOS.db endpoints with zero DEMO fixture leakage', async () => {
  const routes: Record<string, unknown> = {
    '/overview': {
      counts: {
        totalWorks: 421,
        done: 98,
        verified: 20,
        accepted: 99,
        holdPending: 10,
        needsRon: 3,
        openVerifierQueue: 0,
        activeLocks: 0,
        killSwitchEnabled: false,
        dbWalPresent: true,
      },
      capturedAt: '2026-12-07T10:30:00Z',
    },
    '/decisions': [
      {
        id: 'SDEC-51C0C1C2FD',
        workId: 'WRK-01a25016',
        group: 'SOVEREIGN_ACCEPTANCE',
        priority: 'P0',
        mission: 'Approve live deployment',
        problem: 'Pending Ron T4 signoff',
        authorityRequired: 'Ron (T4)',
        authorityVerified: false,
      },
    ],
    '/works': [
      {
        id: 'WRK-01a25016',
        title: 'Live Bridge CORS & Proxy',
        state: 'DONE',
        needsRon: true,
        priority: 'NORMAL',
        ownerActorId: 'ANTIGRAVITY_EXEC',
        workflowId: 'FLOW-BRIDGE',
        evidenceLevel: 'E4',
        updatedAt: '2026-12-07T10:29:00Z',
      },
    ],
    '/verifications': [
      {
        id: 'VRF-335BE9E71818',
        workId: 'WRK-01a2658d-4340-75d4-b602-ffc8ea3f2af0',
        title: 'Workspace & Dual-Lane A2A',
        builderActor: 'ANTIGRAVITY_EXEC',
        builderFamily: 'GOOGLE',
        verifierActor: 'KILO_EXEC',
        verifierFamily: 'OPENWEIGHT',
        independentFamilyCheck: 'PASS',
        workState: 'VERIFIED',
        verdict: 'VERIFIED',
        artifactSha256: 'e723ad7fc91e85ccebcbae2b51c83c1b2c9afe5c9e2015b680adee024e62b818',
        updatedAt: '2026-12-13T20:17:36Z',
      },
    ],
    '/assets': [
      {
        id: 'AST-TOOL-001',
        path: 'capabilities/asset_os/engine.py',
        name: 'Asset Graph Engine',
        category: 'CONTROL_SOURCE',
        bytes: 4096,
        fileSha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        matchPrefix: true,
        fullReferenceHashMatch: 'VERIFIED',
        workId: 'AIOS_DB_LIVE',
        version: 'LV3_OPERATIONAL',
        owner: 'ANTIGRAVITY_BUILDER',
        source: 'AIOS.db::universal_asset_register',
        dependencies: [],
        maturity: 'LV3_OPERATIONAL',
        verification: 'HEALTHY_VERIFIED',
        acceptance: 'ACTIVE',
        previewExcerpt: 'Asset graph core',
      },
    ],
    '/knowledge-docs': [
      {
        id: 'NOTE-1',
        category: 'PLAYBOOK',
        title: 'Kiến trúc Thủ thư Mark',
        version: 'canonical',
        sourcePath: 'wiki/mark.md',
        sha256: null,
        updatedAt: '2026-12-13T11:00:00Z',
        summary: 'Wiki Mark',
        sections: [{ heading: 'Nội dung', body: '# Chi tiết Mark' }],
        relatedIds: ['NOTE-2'],
      },
    ],
    '/ai/sessions': [
      { id: 'AI-CHAT-099', actorId: 'GEMINI_EXEC', platform: 'WEB', workId: 'NONE', contextPercent: null, status: 'ONLINE' },
    ],
    '/architecture/blocks': [
      { id: 'B01', name: 'Core Ledger', layer: 'L1', comparison: 'NO_EXPLICIT_PREFIX_FOUND', pythonFiles: 4 },
    ],
    '/workflows': [
      { id: 'FLOW-AIOS_DB', name: 'AIOS DB Ledger', status: 'ACTIVE' },
    ],
    '/runtime/services': [
      { id: 'SVC-8001', name: 'RON-SHO Bridge', port: 8001, status: 'ONLINE', semanticStatus: 'ONLINE_HEALTHY' },
    ],
  };

  const mockLiveFetch = (async (url: string | URL | Request) => {
    const str = String(url);
    const matchedKey = Object.keys(routes).find((k) => str.includes(k));
    assert.ok(matchedKey, `Unexpected fetch path: ${str}`);
    return new Response(
      JSON.stringify({
        ok: true,
        source: 'aios_db',
        truth_state: 'VERIFIED',
        updated_at_utc: '2026-12-07T10:30:00Z',
        data: routes[matchedKey],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const live = new LiveBridgeAiosAdapter({
    baseUrl: 'https://ronaios.tailf358c7.ts.net',
    fetchImpl: mockLiveFetch,
  });

  const bundle = await live.fetchLiveSnapshotBundle({
    bridge_version: '3.0-adapter-v2',
    db_path: 'AIOS.db',
    db_wal_mode: true,
    read_only_fallback: false,
    active_locks: 0,
    pending_ron_t4: 3,
    server_time_utc: '2026-12-07T10:30:00Z',
  });

  assert.equal(bundle.ok, true);
  assert.equal(bundle.source, 'aios_db');
  assert.equal(bundle.data?.counts.totalWorks, 421);
  assert.equal(bundle.data?.counts.needsRon, 3);
  assert.equal(bundle.data?.meta.dataMode, 'CONNECTED');
  assert.equal(bundle.data?.verifications.length, 1);
  assert.equal(bundle.data?.verifications[0]?.id, 'VRF-335BE9E71818');
  assert.equal(bundle.data?.verifications[0]?.verifierActor, 'KILO_EXEC');
  assert.equal(bundle.data?.verifications[0]?.verdict, 'VERIFIED');
  assert.equal(bundle.data?.assets.length, 1);
  assert.equal(bundle.data?.assets[0]?.id, 'AST-TOOL-001');
  assert.equal(bundle.data?.knowledgeDocs.length, 1);
  assert.equal(bundle.data?.knowledgeDocs[0]?.id, 'NOTE-1');
  assert.equal(bundle.data?.gaps.length, 0);
  assert.equal(bundle.data?.decisions[0]?.id, 'SDEC-51C0C1C2FD');
  assert.equal(bundle.data?.works[0]?.id, 'WRK-01a25016');
  assert.equal(bundle.data?.services[0]?.semanticStatus, 'ONLINE');
});

test('LiveBridgeAiosAdapter awaits real write receipts for decisions, work status, and A2A cancel/retry', async () => {
  const calls: Array<{ url: string; method: string; body: unknown }> = [];
  const writeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const parsedBody = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ url: String(url), method: init?.method ?? 'GET', body: parsedBody });
    return new Response(
      JSON.stringify({
        ok: true,
        source: 'aios_db',
        truth_state: 'VERIFIED',
        updated_at_utc: '2026-12-07T10:31:00Z',
        data: {
          action_id: 'LIVE_WRITE_OK',
          executed: true,
          verified: true,
          accepted: true,
          readback_ok: true,
          requires_sovereign_approval: false,
          truth_state: 'VERIFIED',
          source: 'aios_db',
          updated_at_utc: '2026-12-07T10:31:00Z',
          message: 'Committed to AIOS.db',
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const live = new LiveBridgeAiosAdapter({
    baseUrl: 'https://ronaios.tailf358c7.ts.net',
    fetchImpl: writeFetch,
  });

  const decRes = await live.actDecisionVerdict({
    decision_id: 'SDEC-51C0C1C2FD',
    verdict: 'APPROVE',
    sovereign_confirmed: true,
  });
  assert.equal(decRes.ok, true);
  assert.equal(decRes.data?.executed, true);
  assert.equal(decRes.data?.accepted, true);

  const wrkRes = await live.actUpdateWorkStatus({
    work_id: 'WRK-01a25016',
    status: 'DONE',
    sovereign_confirmed: false,
    note: 'Ready for GP-07',
  });
  assert.equal(wrkRes.ok, true);
  assert.equal(wrkRes.data?.executed, true);

  const cancelRes = await live.actCancelA2aTask('TASK-901');
  assert.equal(cancelRes.ok, true);
  assert.equal(cancelRes.data?.executed, true);

  const retryRes = await live.actRetryA2aDlq('DLQ-01');
  assert.equal(retryRes.ok, true);
  assert.equal(retryRes.data?.executed, true);

  assert.equal(calls.length, 4);
  assert.equal(calls[0].method, 'POST');
  assert.ok(calls[0].url.endsWith('/decisions/SDEC-51C0C1C2FD/verdict'));
  assert.equal(calls[1].method, 'PATCH');
  assert.ok(calls[1].url.endsWith('/works/WRK-01a25016/status'));
  assert.ok(calls[2].url.endsWith('/a2a/tasks/TASK-901/cancel'));
  assert.ok(calls[3].url.endsWith('/a2a/dlq/DLQ-01/retry'));
});

test('GD2: shouldDefaultToLiveMode enables LIVE on :3000/:8451, localhost, and Tailscale; Radar MOCK avoids false SICK', async () => {
  assert.equal(shouldDefaultToLiveMode({ hostname: '127.0.0.1', port: '3000' }), true);
  assert.equal(shouldDefaultToLiveMode({ hostname: '192.168.1.50', port: '3000' }), true);
  assert.equal(shouldDefaultToLiveMode({ hostname: '192.168.1.50', port: '8451' }), true);
  assert.equal(shouldDefaultToLiveMode({ hostname: 'ronaios.tailf358c7.ts.net', port: '' }), true);
  assert.equal(shouldDefaultToLiveMode({ hostname: 'example.com', port: '443' }), false);
  assert.equal(shouldDefaultToLiveMode(null), false);

  const mock = new MockAiosAdapter();
  const report = await mock.runSelfDiagnostics(300);
  const obsPipeline = report.workflow_pipelines.find((p) => p.pipeline_id === 'WF-RUNTIME-OBS');
  assert.ok(obsPipeline);
  assert.equal(
    obsPipeline.steps.some((s) => s.health === 'SICK'),
    false
  );
  assert.equal(
    obsPipeline.steps.some((s) => s.health === 'DEGRADED' && /MOCK|chưa phản hồi/i.test(s.detail_vi)),
    true
  );
});
