import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLiveControlCenterSnapshot,
  normalizeLiveA2aDataset,
  normalizeLiveAsset,
  normalizeLiveDecision,
  normalizeLiveKnowledgeDoc,
  normalizeLiveProject,
  normalizeLiveService,
  normalizeLiveTraceRecord,
  normalizeLiveVerification,
  normalizeLiveWork,
} from './liveSnapshotMapper';

const SAMPLE_ISO = '2026-12-07T10:58:32Z';
const SAMPLE_URL = 'https://ronaios.tailf358c7.ts.net';

test('buildLiveControlCenterSnapshot hydrates real AIOS.db counts and strips all DEMO_SNAPSHOT fixture issues', () => {
  const snapshot = buildLiveControlCenterSnapshot({
    baseUrl: SAMPLE_URL,
    capturedAtUtc: SAMPLE_ISO,
    health: {
      bridge_version: '3.0-adapter-v2',
      db_path: 'C:\\Users\\phatt\\AppData\\Local\\RON_AIOS_VAULT\\current_truth\\AIOS.db',
      db_wal_mode: true,
      read_only_fallback: false,
      active_locks: 2,
      pending_ron_t4: 3,
      server_time_utc: SAMPLE_ISO,
    },
    overviewRaw: {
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
      capturedAt: SAMPLE_ISO,
    },
    decisionsRaw: [
      {
        id: 'SDEC-51C0C1C2FD',
        workId: 'WRK-01a21bca-2e10-7fce-aee1-22b493165fff',
        group: 'SOVEREIGN_ACCEPTANCE',
        priority: 'P0',
        mission: 'Nghiệm thu trọn bộ thành phẩm GEMINI_QUOTA_SAVER_EXTERNAL_SUITE_20261202',
        problem: 'Sovereign ACCEPT confirmed by Captain Ron',
        authorityRequired: 'T4 Sovereign',
        authorityVerified: true,
        capturedAt: SAMPLE_ISO,
      },
    ],
    worksRaw: [
      {
        id: 'WRK-01a25016-8aaa-74b9-90cd-13af5bdb607d',
        title: 'Switch Dual-Scan Lane B/C',
        state: 'VERIFIED',
        needsRon: true,
        priority: 'NORMAL',
        ownerActorId: 'ANTIGRAVITY_EXEC',
        verifierId: 'KILO_EXEC',
        workflowId: 'FEDERATED_STATION',
        evidenceLevel: 'E3',
        updatedAt: SAMPLE_ISO,
      },
    ],
    sessionsRaw: [
      {
        id: 'AI-CHAT-099',
        actorId: 'GEMINI_EXEC',
        platform: 'GEMINI_WEB',
        workId: 'NONE',
        contextPercent: null,
        status: 'ONLINE',
      },
    ],
    a2aStateRaw: {
      agents: [{ actor_id: 'ANTIGRAVITY_BUILDER', model_family: 'ANTIGRAVITY', authority_tier: 'T2_EXEC', status: 'ACTIVE' }],
      locks: [{ lock_id: 'LCK-8A64', scope_path: 'tests/test_wiring.py', actor_id: 'ANTIGRAVITY_EXEC', fencing_token: '3', ttl_seconds: null }],
      threadCount: 57,
      messageCount: 76,
    },
    blocksRaw: [
      { id: 'B01', name: 'B01 (LIVE_DB)', layer: 'T1', sha256: 'UNKNOWN', comparison: 'NO_EXPLICIT_PREFIX_FOUND', pythonFiles: 0 },
    ],
    workflowsRaw: [
      { workflowId: 'FLOW-AIOS_DB', name: 'Auto Flow: ron-sho-aios-db', priority: 'P1', auditLevel: 'E3', workflowState: 'ACTIVE' },
    ],
    servicesRaw: [
      { port: 8001, name: 'Bridge', httpStatus: null, semanticStatus: 'ONLINE_HEALTHY', listening: false, responseSha256: null, lastHeartbeat: SAMPLE_ISO },
    ],
  });

  assert.equal(snapshot.meta.dataMode, 'CONNECTED');
  assert.equal(snapshot.meta.freshness, 'FRESH');
  assert.equal(snapshot.counts.totalWorks, 421);
  assert.equal(snapshot.counts.needsRon, 3);
  assert.equal(snapshot.counts.openVerifierQueue, 0);
  assert.equal(snapshot.counts.activeLocks, 1);
  // Zero old DEMO_SNAPSHOT fixture issues
  assert.equal(snapshot.gaps.length, 0);
  assert.equal(snapshot.incidents.length, 0);
  assert.equal(snapshot.decisions.length, 1);
  assert.equal(snapshot.decisions[0].id, 'SDEC-51C0C1C2FD');
  assert.ok(snapshot.decisions[0].options.length >= 2);
  assert.equal(snapshot.works[0].id, 'WRK-01a25016-8aaa-74b9-90cd-13af5bdb607d');
  assert.equal(snapshot.works[0].priority, 'P1');
  assert.equal(snapshot.sessions[0].workId, null);
  assert.equal(snapshot.services[0].semanticStatus, 'ONLINE');
});

test('normalizeLiveDecision fills required UI fields without injecting demo text', () => {
  const dec = normalizeLiveDecision(
    {
      id: 'DEC-F5E040473CC1',
      workId: 'WRK-01a212ac',
      group: 'OPERATIONAL_ESCALATION',
      priority: 'P1',
      mission: 'VERIFY_CIRCUIT_TRIPPED',
      problem: 'CIRCUIT_TRIPPED',
      authorityRequired: 'SOVEREIGN_RON',
      authorityVerified: true,
    },
    SAMPLE_URL,
    SAMPLE_ISO
  );
  assert.equal(dec.id, 'DEC-F5E040473CC1');
  assert.equal(dec.priority, 'P1');
  assert.ok(dec.options.length === 2);
  assert.ok(dec.expected.length > 0);
  assert.ok(dec.actual.includes('CIRCUIT_TRIPPED'));
});

test('normalizeLiveWork preserves TruthGuard provenance and maps UNKNOWN work state cleanly', () => {
  const work = normalizeLiveWork(
    {
      id: 'WRK-01a2500f',
      title: 'MCP Auto-Bind',
      state: 'UNKNOWN',
      needsRon: false,
      priority: 'NORMAL',
      ownerActorId: 'GEMINI_EXEC',
      evidenceLevel: 'E1',
    },
    SAMPLE_URL,
    SAMPLE_ISO
  );
  assert.equal(work.state, 'HOLD_PENDING');
  assert.ok(work.actual.includes('UNKNOWN'));
  assert.equal(work.provenance.mode, 'CONNECTED');
});

test('normalizeLiveService maps ONLINE_HEALTHY to ONLINE and preserves degraded incidents', () => {
  const okSvc = normalizeLiveService({ port: 8001, name: 'Bridge', semanticStatus: 'ONLINE_HEALTHY' });
  const badSvc = normalizeLiveService({ port: 8788, name: 'Health', semanticStatus: 'ERROR_404' });
  assert.equal(okSvc.semanticStatus, 'ONLINE');
  assert.equal(badSvc.semanticStatus, 'ERROR_404');
});

test('normalizeLiveTraceRecord maps gemini_web live trace into native v2.9.2 AgentTraceRecord fields', () => {
  const row = normalizeLiveTraceRecord(
    {
      trace_id: 'trc_e83c158275a24584',
      ai_source: 'gemini_web',
      actor_id: 'AI-CHAT-099',
      id_ai: 'gemini_web',
      permission: 'R+W+X',
      status: 'SUCCESS',
      tool: 'execute_command',
      work_id: 'UNKNOWN',
      duration_ms: 1853,
      timestamp_iso: '2026-12-07T10:36:11.617697Z',
    },
    SAMPLE_ISO
  );
  assert.equal(row.trace_id, 'trc_e83c158275a24584');
  assert.equal(row.ai_source, 'GEMINI');
  assert.equal(row.env, 'BROWSER');
  assert.equal(row.id_ai, 'AI-CHAT-099');
  assert.equal(row.actor_id, 'UNKNOWN');
  assert.equal(row.chat_name, '—');
  assert.equal(row.target, '—');
  assert.equal(row.permission, 'R+W+X');
  assert.equal(row.duration_ms, 1853);

  const enriched = normalizeLiveTraceRecord(
    {
      trace_id: 'trc_enriched_01',
      ai_source: 'gemini_web',
      env: 'BROWSER',
      actor_id: '1fb2a89c..fa02',
      chat_name: 'Phân tích giao diện A2A',
      id_ai: 'AI-CHAT-100',
      permission: 'R+W+X',
      tools_count: 55,
      status: 'SUCCESS',
      tool: 'write_file',
      target: 'src/App.tsx',
      work_id: 'WRK-01a24fd8',
      duration_ms: 420,
      timestamp_iso: '2026-12-07T10:37:00Z',
    },
    SAMPLE_ISO
  );
  assert.equal(enriched.actor_id, '1fb2a89c..fa02');
  assert.equal(enriched.chat_name, 'Phân tích giao diện A2A');
  assert.equal(enriched.id_ai, 'AI-CHAT-100');
  assert.equal(enriched.tools_count, 55);
  assert.equal(enriched.target, 'src/App.tsx');
});

test('normalizeLiveProject and normalizeLiveA2aDataset map real Bridge payloads with empty verified arrays', () => {
  const prj = normalizeLiveProject(
    {
      id: 'PRJ-VISUAL-LEGO-STUDIO',
      code: 'PRJ-VISUAL-L',
      name: 'RON-SHO Visual Lego Software Studio',
      leadAgent: 'ANTIGRAVITY_EXEC',
      verifierAgent: 'CODEX_EXEC',
      sopTemplate: 'OW01',
      tasks: [],
    },
    SAMPLE_ISO
  );
  assert.equal(prj.id, 'PRJ-VISUAL-LEGO-STUDIO');
  assert.equal(prj.tasks.length, 0);
  assert.equal(prj.status, 'ACTIVE');

  const a2a = normalizeLiveA2aDataset(
    {
      agents: [{ actor_id: 'CODEX_EXEC', model_family: 'CODEX', authority_tier: 'T2_EXEC', status: 'ACTIVE' }],
      locks: [{ lock_id: 'LCK-1', scope_path: 'a.py', actor_id: 'CODEX_EXEC', fencing_token: '2' }],
      threadCount: 12,
      messageCount: 34,
    },
    SAMPLE_ISO
  );
  assert.equal(a2a.agents.length, 1);
  assert.equal(a2a.agents[0].provider_family, 'OpenAI');
  assert.equal(a2a.locks.length, 1);
  assert.equal(a2a.summary.wire_events, 34);
  assert.equal(a2a.tasks.length, 0);
});

test('normalizeLiveVerification and buildLiveControlCenterSnapshot hydrate real GP-07 receipts', () => {
  const vrf = normalizeLiveVerification(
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
      verdict: 'PASS',
      artifactSha256: 'e723ad7fc91e85ccebcbae2b51c83c1b2c9afe5c9e2015b680adee024e62b818',
      updatedAt: SAMPLE_ISO,
    },
    SAMPLE_ISO
  );
  assert.equal(vrf.id, 'VRF-335BE9E71818');
  assert.equal(vrf.verifierActor, 'KILO_EXEC');
  assert.equal(vrf.independentFamilyCheck, 'PASS');
  assert.equal(vrf.verdict, 'VERIFIED');
  assert.equal(vrf.humanAcceptance, 'PENDING');

  const snap = buildLiveControlCenterSnapshot({
    baseUrl: SAMPLE_URL,
    capturedAtUtc: SAMPLE_ISO,
    overviewRaw: { counts: { totalWorks: 1, verified: 1 } },
    verificationsRaw: [vrf],
  });
  assert.equal(snap.verifications.length, 1);
  assert.equal(snap.verifications[0].id, 'VRF-335BE9E71818');
});

test('normalizeLiveAsset and normalizeLiveKnowledgeDoc hydrate SYS-04 and PRJ-02 from AIOS.db', () => {
  const asset = normalizeLiveAsset({
    id: 'AST-TOOL-001',
    path: 'capabilities/asset_os/engine.py',
    name: 'Asset Graph Engine',
    category: 'CONTROL_SOURCE',
    bytes: null,
    fileSha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    matchPrefix: false,
    fullReferenceHashMatch: 'VERIFIED',
  });
  assert.equal(asset.id, 'AST-TOOL-001');
  assert.equal(asset.bytes, null);
  assert.equal(asset.matchPrefix, false);

  const doc = normalizeLiveKnowledgeDoc(
    {
      id: 'NOTE-1',
      category: 'PLAYBOOK',
      title: 'Kiến trúc Thủ thư Mark',
      sourcePath: 'wiki/mark.md',
      summary: 'Wiki Mark',
      sections: [{ heading: 'Nội dung', body: '# Chi tiết Mark' }],
      relatedIds: ['NOTE-2'],
    },
    SAMPLE_ISO
  );
  assert.equal(doc.id, 'NOTE-1');
  assert.equal(doc.category, 'PLAYBOOK');
  assert.deepEqual(doc.relatedIds, ['NOTE-2']);

  const snap = buildLiveControlCenterSnapshot({
    baseUrl: SAMPLE_URL,
    capturedAtUtc: SAMPLE_ISO,
    overviewRaw: { counts: { totalWorks: 1 } },
    assetsRaw: [asset],
    knowledgeDocsRaw: [doc],
  });
  assert.equal(snap.assets.length, 1);
  assert.equal(snap.knowledgeDocs.length, 1);
  assert.equal(snap.counts.hubAssets, 1);
});
