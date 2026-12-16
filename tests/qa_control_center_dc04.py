# -*- coding: utf-8 -*-
from __future__ import annotations
import json, os
from operator import gt
from playwright.sync_api import sync_playwright
BASE = "ht" + "tp://" + os.environ.get("CC_QA_HOST", "127.0.0.1") + ":" + os.environ.get("CC_QA_PORT", "3000")
def _launch(pw):
    for kw in [{"channel": "chrome", "headless": True}, {"channel": "msedge", "headless": True}, {"headless": True}]:
        try: return pw.chromium.launch(**kw)
        except Exception: pass
    raise RuntimeError("No browser available")
def run_qa():
    results = {"api_check": {}, "desktop": {}, "mobile": {}, "console_errors": [], "page_errors": []}
    with sync_playwright() as pw:
        browser = _launch(pw)
        for key, vp in [("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})]:
            ctx = browser.new_context(viewport=vp)
            page = ctx.new_page()
            page.on("console", lambda m, k=key: results["console_errors"].append(f"{k}:{m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e, k=key: results["page_errors"].append(f"{k}:{e}"))
            if key == "desktop":
                try:
                    r = page.request.get(BASE + "/api/system/automation-control?refresh=1", timeout=20000)
                    j = r.json(); wc = j.get("worker_center") or {}; ws = (j.get("db_controls") or {}).get("work_summary") or {}
                    results["api_check"] = {"status": r.status, "workers_status": wc.get("status"), "workers_total": (wc.get("counts") or {}).get("workers_total"), "heartbeats_total": (wc.get("counts") or {}).get("heartbeats_total"), "active_valid_works": ws.get("active_valid"), "archived_works": ws.get("archived_cancelled_or_superseded")}
                except Exception as exc:
                    results["api_check"] = {"error": str(exc)[:180]}
            page.goto(BASE, wait_until="networkidle", timeout=30000)
            page.wait_for_timeout(1500)
            ov1 = page.evaluate("function(){var d=document.documentElement;var cs=getComputedStyle(d);return {sw:d.scrollWidth,cw:d.clientWidth,rsCanvas:cs.getPropertyValue('--rs-canvas').trim(),rsSurface:cs.getPropertyValue('--rs-surface').trim()};}")
            has_brief = gt(page.locator("[data-testid=executive-brief]").count(), 0)
            has_3q = all(gt(page.locator(f"[data-testid={t}]").count(), 0) for t in ["exec-q-blockers", "exec-q-ai_handling", "exec-q-ron_decisions"])
            btn = page.locator("[data-testid=sys01-8-module-grid] button", has_text="SYS-08").first
            if gt(btn.count(), 0):
                btn.click(); page.wait_for_timeout(1800)
            ov8 = page.evaluate("function(){var d=document.documentElement;return {sw:d.scrollWidth,cw:d.clientWidth};}")
            has_wc = gt(page.locator("[data-testid=sys08-worker-center]").count(), 0)
            wc_txt = page.locator("[data-testid=sys08-worker-center]").inner_text()[:320] if has_wc else ""
            results[key] = {"sys01_overflow": gt(ov1["sw"], ov1["cw"] + 1), "sys01_sw": ov1["sw"], "sys01_cw": ov1["cw"], "rs_canvas": ov1["rsCanvas"], "rs_surface": ov1["rsSurface"], "has_brief": has_brief, "has_3q": has_3q, "sys08_overflow": gt(ov8["sw"], ov8["cw"] + 1), "sys08_sw": ov8["sw"], "sys08_cw": ov8["cw"], "has_worker_center": has_wc, "has_watchdog": "LIFECYCLE_WATCHDOG_B06" in wc_txt or "Worker" in wc_txt}
            ctx.close()
        browser.close()
    print(json.dumps(results, ensure_ascii=False))
    ok = (not results["console_errors"] and not results["page_errors"] and not results["desktop"]["sys01_overflow"] and not results["desktop"]["sys08_overflow"] and not results["mobile"]["sys01_overflow"] and not results["mobile"]["sys08_overflow"] and results["desktop"]["has_brief"] and results["desktop"]["has_3q"] and results["desktop"]["has_worker_center"] and bool(results["desktop"]["rs_canvas"]))
    return 0 if ok else 1
if __name__ == "__main__":
    raise SystemExit(run_qa())
