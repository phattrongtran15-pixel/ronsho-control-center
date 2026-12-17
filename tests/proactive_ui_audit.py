#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Wave 5 Proactive Multi-Device UI Auditor (Desktop + iPhone 14/15 Pro Max + Galaxy S21 Ultra)."""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any, Dict, List

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def _launch_browser(p: Any) -> Any:
    chrome_candidates = [
        Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
        Path(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"),
    ]
    chrome_exe = next((str(c) for c in chrome_candidates if c.exists()), None)
    if chrome_exe:
        return p.chromium.launch(
            headless=True,
            executable_path=chrome_exe,
            args=["--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage"],
        )
    return p.chromium.launch(headless=True)


def _measure_page(page: Any, open_assistant: bool, is_mobile: bool) -> Dict[str, Any]:
    return page.evaluate(
        """({ openAssistant, isMobile }) => {
          const overflowPx = Math.max(0, Math.round(document.documentElement.scrollWidth - window.innerWidth));
          const iframeCount = document.querySelectorAll('iframe').length;
          let clippedOverviewCards = 0;
          const grid = document.querySelector('[data-testid="sys01-8-module-grid"]');
          if (grid) {
            for (const btn of Array.from(grid.querySelectorAll('button'))) {
              const rect = btn.getBoundingClientRect();
              if (rect.width > 0 && rect.width < 170) clippedOverviewCards += 1;
            }
          }
          let smallTouchTargets = 0;
          let iosZoomRiskInputs = 0;
          if (isMobile) {
            const navBtns = Array.from(document.querySelectorAll('nav button'));
            for (const b of navBtns) {
              const r = b.getBoundingClientRect();
              if (r.width > 0 && r.height > 0 && r.height < 44) smallTouchTargets += 1;
            }
            const inputs = Array.from(document.querySelectorAll('[data-testid="steward-companion-panel"] textarea'));
            for (const el of inputs) {
              const fs = parseFloat(window.getComputedStyle(el).fontSize || '16');
              if (fs < 16) iosZoomRiskInputs += 1;
            }
          }
          const assistantVisible = Boolean(document.querySelector('[data-testid="steward-companion-panel"]'));
          const modeTrigger = document.querySelector('[data-testid="steward-mode-trigger"]');
          const modeText = modeTrigger ? (modeTrigger.textContent || '').trim() : '';
          const proactiveStrip = Boolean(document.querySelector('[data-testid="proactive-audit-strip"]'));
          return {
            overflowPx,
            iframeCount,
            clippedOverviewCards,
            smallTouchTargets,
            iosZoomRiskInputs,
            assistantVisible,
            modeText,
            proactiveStrip,
          };
        }""",
        {"openAssistant": open_assistant, "isMobile": is_mobile},
    )


def audit_viewport(browser: Any, base_url: str, spec: Dict[str, Any]) -> Dict[str, Any]:
    console_errors: List[str] = []
    page_errors: List[str] = []
    http_errors: List[str] = []
    notes: List[str] = []

    ctx = browser.new_context(
        viewport={"width": spec["width"], "height": spec["height"]},
        is_mobile=spec["is_mobile"],
        has_touch=spec["is_mobile"],
    )
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text[:160]) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)[:160]))
    page.on(
        "response",
        lambda r: http_errors.append(f"{r.status} {r.url[:80]}")
        if r.status >= 400 and "/api/aios-proxy" not in r.url
        else None,
    )

    try:
        page.goto(base_url, wait_until="domcontentloaded", timeout=20000)
        page.wait_for_timeout(1600)
        if spec.get("open_assistant"):
            toggle = page.locator('[data-testid="commandbar-assistant-toggle"]')
            if toggle.count() > 0 and toggle.first.is_visible():
                toggle.first.click()
                page.wait_for_timeout(700)
        elif spec["is_mobile"] and spec.get("test_mobile_sheet"):
            more_btn = page.locator("nav button").last
            if more_btn.count() > 0:
                more_btn.click()
                page.wait_for_timeout(450)
                assistant_btn = page.locator('[data-testid="mobile-open-assistant-btn"]')
                if assistant_btn.count() > 0:
                    notes.append("mobile_assistant_cta_visible")
                    assistant_btn.click()
                    page.wait_for_timeout(550)

        m = _measure_page(page, bool(spec.get("open_assistant")), spec["is_mobile"])
        if m.get("modeText"):
            notes.append(f"mode={m['modeText']}")
        if m.get("proactiveStrip"):
            notes.append("proactive_strip_visible")
        passed = (
            m["overflowPx"] <= 1
            and m["iframeCount"] == 0
            and len(console_errors) == 0
            and len(page_errors) == 0
            and m["clippedOverviewCards"] == 0
            and m["smallTouchTargets"] == 0
            and m["iosZoomRiskInputs"] == 0
        )
        return {
            "name": spec["name"],
            "width": spec["width"],
            "height": spec["height"],
            "passed": passed,
            "overflowPx": m["overflowPx"],
            "consoleErrors": len(console_errors),
            "pageErrors": len(page_errors),
            "httpErrors": len(http_errors),
            "iframeCount": m["iframeCount"],
            "smallTouchTargets": m["smallTouchTargets"],
            "clippedOverviewCards": m["clippedOverviewCards"],
            "iosZoomRiskInputs": m["iosZoomRiskInputs"],
            "assistantOpen": bool(m["assistantVisible"]),
            "notes": notes + console_errors[:2] + page_errors[:2],
        }
    finally:
        ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:3000")
    ap.add_argument("--scope", default="full")
    args = ap.parse_args()

    t0 = time.monotonic()
    specs = [
        {"name": "desktop_1440", "width": 1440, "height": 900, "is_mobile": False, "open_assistant": False},
        {"name": "desktop_with_assistant", "width": 1440, "height": 900, "is_mobile": False, "open_assistant": True},
        {"name": "iphone_14_15_pro_max", "width": 430, "height": 932, "is_mobile": True, "test_mobile_sheet": True},
        {"name": "galaxy_s21_ultra", "width": 412, "height": 915, "is_mobile": True, "test_mobile_sheet": True},
    ]

    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = _launch_browser(p)
        try:
            results = [audit_viewport(browser, args.url, s) for s in specs]
        finally:
            browser.close()

    payload = {
        "ok": True,
        "durationMs": int((time.monotonic() - t0) * 1000),
        "viewports": results,
    }
    print(json.dumps(payload, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
