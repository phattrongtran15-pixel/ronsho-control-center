import test from 'node:test';
import assert from 'node:assert/strict';
import { TRANSLATIONS, pickLocaleText, translateKey } from './translations';

test('VI and EN translation tables have 100% key parity', () => {
  const viKeys = Object.keys(TRANSLATIONS.vi).sort();
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  assert.deepEqual(viKeys, enKeys);
  assert.ok(viKeys.length >= 60);
});

test('translateKey resolves locale strings and falls back gracefully', () => {
  assert.equal(translateKey('vi', 'report.copyBrief'), 'Sao chép tóm tắt');
  assert.equal(translateKey('en', 'report.copyBrief'), 'Copy brief');
  assert.equal(translateKey('vi', 'shell.readOnlyKillSwitch'), 'Chỉ đọc · Khóa khẩn: Tắt');
  assert.equal(translateKey('en', 'nonexistent.key', 'Fallback'), 'Fallback');
});

test('pickLocaleText switches cleanly between vi and en', () => {
  assert.equal(pickLocaleText('vi', 'Xin chào', 'Hello'), 'Xin chào');
  assert.equal(pickLocaleText('en', 'Xin chào', 'Hello'), 'Hello');
});
