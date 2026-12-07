import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendBlocksToNote,
  buildCapabilityMatrix,
  buildStewardSystemDossier,
  createDefaultAssistantConfig,
  createDefaultStewardMemories,
  createInitialAiNotes,
  createNewConversation,
  filterConversations,
  parseMarkdownToNoteBlocks,
  serializeNoteToMarkdown,
  undoBlocksFromNote,
} from './stewardWorkspace';
import { DEMO_SNAPSHOT } from './demoSnapshot';
import type { SelfHealthDiagnosticReport } from '../adapters/aiosAdapter';

test('parseMarkdownToNoteBlocks converts headings, bullets, checklists, callouts, and code diagrams', () => {
  const md = [
    '# Kế hoạch nâng cấp',
    '## Bước 1',
    '- [x] Kiểm tra Bridge :8001',
    '- [ ] Kiểm tra nút bấm lỗi',
    '- Dòng gạch đầu dòng',
    '1. Mục số một',
    '> Cảnh báo fail-closed',
    '```diagram',
    '[Ron T4] -> [Bridge] -> [AIOS.db]',
    '```',
  ].join('\n');

  const blocks = parseMarkdownToNoteBlocks(md);
  assert.equal(blocks.length, 8);
  assert.equal(blocks[0].type, 'h1');
  assert.equal(blocks[1].type, 'h2');
  assert.equal(blocks[2].type, 'todo');
  assert.equal(blocks[2].checked, true);
  assert.equal(blocks[3].type, 'todo');
  assert.equal(blocks[3].checked, false);
  assert.equal(blocks[4].type, 'bullet');
  assert.equal(blocks[5].type, 'numbered');
  assert.equal(blocks[6].type, 'callout');
  assert.equal(blocks[7].type, 'code');
  assert.equal(blocks[7].language, 'diagram');
});

test('appendBlocksToNote and undoBlocksFromNote cleanly support Chat -> Note paste and Undo', () => {
  const notes = createInitialAiNotes('2026-12-07T00:00:00Z');
  const target = notes[0];
  const initialCount = target.blocks.length;

  const newBlocks = parseMarkdownToNoteBlocks('## Ghi chú từ Steward\n- Đã xác nhận cổng :8001');
  const { updatedNote, addedIds } = appendBlocksToNote(target, newBlocks);
  assert.equal(updatedNote.blocks.length, initialCount + 2);
  assert.equal(addedIds.length, 2);

  const undone = undoBlocksFromNote(updatedNote, addedIds);
  assert.equal(undone.blocks.length, initialCount);

  const exported = serializeNoteToMarkdown(undone);
  assert.ok(exported.includes('# Kiến trúc RON-SHO'));
});

test('filterConversations separates active vs archived chats and filters by search query', () => {
  const c1 = createNewConversation('Rà soát Firmware Hardening', '2026-12-07T01:00:00Z');
  const c2 = {
    ...createNewConversation('Tóm tắt tâm lý học', '2026-12-07T02:00:00Z'),
    archived: true,
  };
  const c3 = createNewConversation('Chẩn đoán nút bấm lỗi', '2026-12-07T03:00:00Z');

  const activeAll = filterConversations([c1, c2, c3], '', false);
  assert.deepEqual(
    activeAll.map((c) => c.title),
    ['Chẩn đoán nút bấm lỗi', 'Rà soát Firmware Hardening']
  );

  const archived = filterConversations([c1, c2, c3], '', true);
  assert.equal(archived.length, 1);
  assert.equal(archived[0].title, 'Tóm tắt tâm lý học');

  const matched = filterConversations([c1, c2, c3], 'firmware', false);
  assert.equal(matched.length, 1);
  assert.equal(matched[0].id, c1.id);
});

test('buildStewardSystemDossier embeds current module, Context Basket, live diagnostics, memories, and open note', () => {
  const memories = createDefaultStewardMemories('2026-12-07T00:00:00Z');
  const notes = createInitialAiNotes('2026-12-07T00:00:00Z');
  const diag: SelfHealthDiagnosticReport = {
    checked_at_utc: '2026-12-07T00:00:00Z',
    adapter_mode: 'MOCK',
    connection_badge: 'MOCK_ACTIVE',
    bridge_url: 'http://127.0.0.1:8001',
    bridge_reachable: false,
    bridge_latency_ms: null,
    data_freshness: {
      isOnTime: true,
      ageSeconds: 10,
      state: 'ON_TIME',
      labelVi: 'Đúng hạn',
      labelEn: 'On time',
    },
    truth_guard_checks: [],
    button_probes: [
      {
        action_id: 'act-test-1',
        button_label: 'Phê duyệt T4',
        screen_location: 'M02_DECISIONS',
        authority_level: 'SOVEREIGN_APPROVAL_REQUIRED',
        method: 'POST',
        endpoint: '/decisions/t4',
        health: 'HEALTHY',
        truth_state: 'MOCK',
        latency_ms: 12,
        writable_now: true,
        detail_vi: 'Hoạt động bình thường',
        checked_at_utc: '2026-12-07T00:00:00Z',
      },
    ],
    workflow_pipelines: [],
    sick_count: 0,
    degraded_count: 0,
    healthy_count: 1,
  };
  const cfg = createDefaultAssistantConfig();

  const dossier = buildStewardSystemDossier({
    activeModule: 'M01_EXECUTIVE',
    activeModuleTitle: 'Tổng quan Điều hành',
    snapshot: DEMO_SNAPSHOT,
    diagnosticReport: diag,
    memories,
    notes,
    activeNoteId: notes[0].id,
    selectedEntityLabel: 'WORK · WRK-001',
    contextBasket: [
      {
        id: 'pin-1',
        kind: 'WORK',
        refId: 'WRK-001',
        label: 'Hardening Bridge :8001',
        summary: 'Trạng thái VERIFIED',
        sourceState: 'DEMO',
      },
    ],
    assistantConfig: cfg,
  });

  assert.ok(dossier.includes('M01_EXECUTIVE'));
  assert.ok(dossier.includes('WRK-001'));
  assert.ok(dossier.includes('CONTEXT BASKET'));
  assert.ok(dossier.includes('CHẨN ĐOÁN TỪNG NÚT BẤM'));
  assert.ok(dossier.includes('Anh Ron'));
  assert.ok(dossier.includes(notes[0].title));
});

test('buildCapabilityMatrix returns exactly 30 capabilities with truthful LIVE/PARTIAL/NOT_CONNECTED/UNKNOWN status', () => {
  const disconnected = buildCapabilityMatrix({
    aiProviderStatus: 'NOT_CONNECTED',
    bridgeLive: false,
    bridgeMode: 'LIVE',
    a2aLive: false,
    cliReady: false,
    hasDiagnosticReport: true,
  });
  assert.equal(disconnected.length, 30);
  const dbRead = disconnected.find((c) => c.num === '11');
  assert.equal(dbRead?.status, 'UNKNOWN');
  const sourceQa = disconnected.find((c) => c.num === '06');
  assert.equal(sourceQa?.status, 'NOT_CONNECTED');

  const liveAll = buildCapabilityMatrix({
    aiProviderStatus: 'LIVE',
    bridgeLive: true,
    bridgeMode: 'LIVE',
    a2aLive: true,
    cliReady: true,
    hasDiagnosticReport: true,
  });
  assert.equal(liveAll.length, 30);
  assert.equal(liveAll.find((c) => c.num === '11')?.status, 'LIVE');
  assert.equal(liveAll.find((c) => c.num === '23')?.status, 'LIVE');
});
