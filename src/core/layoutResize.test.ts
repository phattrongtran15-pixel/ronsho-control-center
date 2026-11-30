import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COPILOT_DEFAULT,
  COPILOT_MAX,
  COPILOT_MIN,
  MIN_CENTER_WIDTH,
  SIDEBAR_DEFAULT,
  SIDEBAR_MAX,
  SIDEBAR_MIN,
  clampCopilotWidth,
  clampSidebarWidth,
  resolveSafePaneWidths,
} from './layoutResize';

test('clampSidebarWidth enforces 220-380 bounds and protects 420px center width', () => {
  assert.equal(clampSidebarWidth(150, 1440, true, 400), SIDEBAR_MIN);
  assert.equal(clampSidebarWidth(500, 1440, true, 400), SIDEBAR_MAX);
  // 1020 - 420 (center) - 340 (copilot) = 260 max sidebar
  assert.equal(clampSidebarWidth(350, 1020, true, 340), 260);
});

test('clampCopilotWidth enforces 320-600 bounds and protects 420px center width', () => {
  assert.equal(clampCopilotWidth(200, 1440, true, 270), COPILOT_MIN);
  assert.equal(clampCopilotWidth(700, 1600, true, 270), COPILOT_MAX);
  // 1150 - 420 (center) - 270 (sidebar) = 460 max copilot
  assert.equal(clampCopilotWidth(560, 1150, true, 270), 460);
});

test('resolveSafePaneWidths preserves >= 420px center on desktop and undocks copilot on narrow viewports', () => {
  const desktop = resolveSafePaneWidths({
    viewportWidth: 1440,
    sidebarOpen: true,
    sidebarWidth: SIDEBAR_DEFAULT,
    copilotOpen: true,
    copilotWidth: COPILOT_DEFAULT,
  });
  assert.equal(desktop.canDockCopilot, true);
  assert.equal(desktop.sidebarWidth, 270);
  assert.equal(desktop.copilotWidth, 400);
  assert.equal(desktop.centerWidth, 770);
  assert.ok(desktop.centerWidth >= MIN_CENTER_WIDTH);

  const tightDesktop = resolveSafePaneWidths({
    viewportWidth: 1080,
    sidebarOpen: true,
    sidebarWidth: 360,
    copilotOpen: true,
    copilotWidth: 500,
  });
  assert.equal(tightDesktop.canDockCopilot, true);
  assert.ok(tightDesktop.centerWidth >= MIN_CENTER_WIDTH);

  const mobile = resolveSafePaneWidths({
    viewportWidth: 390,
    sidebarOpen: false,
    sidebarWidth: 270,
    copilotOpen: true,
    copilotWidth: 400,
  });
  assert.equal(mobile.canDockCopilot, false);
});
