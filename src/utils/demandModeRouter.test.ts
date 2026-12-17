import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAutoRouteBadge,
  parseAiModeDirective,
  resolveModeByDemand,
} from './demandModeRouter';
import { createDefaultModeStudioConfig } from './modeRegistry';

test('routes page review and testing demands to VERIFY with proactive-audit trigger', () => {
  const r = resolveModeByDemand('Em có review và kiểm thử được trang overview ko?', 'AUTO');
  assert.equal(r.resolvedMode, 'VERIFY');
  assert.equal(r.autoTriggerSkill, 'proactive-audit');
});

test('routes iPhone / Android audit demands to VERIFY + proactive-audit', () => {
  const r = resolveModeByDemand('Test trang trên iphone và mobile android giúp anh', 'AUTO');
  assert.equal(r.resolvedMode, 'VERIFY');
  assert.equal(r.autoTriggerSkill, 'proactive-audit');
});

test('routes discrepancy analysis to ANALYZE', () => {
  const r = resolveModeByDemand('Tại sao tổng work là 940 mà chỉ thấy 187 và lệch 753?', 'AUTO');
  assert.equal(r.resolvedMode, 'ANALYZE');
});

test('honors custom trigger keywords edited in Mode Studio Settings', () => {
  const cfg = createDefaultModeStudioConfig();
  const planMode = cfg.modes.find((m) => m.id === 'PLAN');
  assert.ok(planMode);
  planMode.triggerKeywords.push('chiến dịch quý 1');
  const r = resolveModeByDemand('Chuẩn bị chiến dịch quý 1 cho anh', 'AUTO', cfg.modes);
  assert.equal(r.resolvedMode, 'PLAN');
});

test('parses AI self-switch directives safely (read-only auto-upgrade + write suggestion)', () => {
  const upgraded = parseAiModeDirective('[[AUTO_SWITCH:VERIFY|Phát hiện yêu cầu soi lỗi thực tế]]\nKết quả kiểm chứng...');
  assert.equal(upgraded.upgradedToMode, 'VERIFY');
  assert.equal(upgraded.cleanReply, 'Kết quả kiểm chứng...');

  const blockedExec = parseAiModeDirective('[[AUTO_SWITCH:EXECUTE|Không được tự nhảy quyền ghi]]\nNội dung');
  assert.equal(blockedExec.upgradedToMode, null);

  const suggested = parseAiModeDirective('Nội dung\n[[SUGGEST_MODE:EXECUTE|Cần chạy đồng bộ]]');
  assert.equal(suggested.suggestedMode, 'EXECUTE');
  assert.equal(suggested.suggestedReason, 'Cần chạy đồng bộ');
});

test('respects manual pinned mode override', () => {
  const r = resolveModeByDemand('Em có review và kiểm thử được trang overview ko?', 'PLAN');
  assert.equal(r.resolvedMode, 'PLAN');
  assert.equal(r.autoTriggerSkill, null);
  assert.equal(formatAutoRouteBadge('AUTO', 'VERIFY'), 'AUTO → VERIFY');
});
