"""UI click robot for RON-SHO Control Center (System domain).

Opens each System page, tests visible controls, and classifies real outcomes.
All non-GET requests are fulfilled with a mock HTTP 200 JSON response so no
click can write to AIOS.db and no false net::ERR_FAILED console errors occur.

Usage:
    python tests/e2e/ui_click_robot.py --base http://127.0.0.1:3000 --out qa_robot_mock
    python tests/e2e/ui_click_robot.py --base http://127.0.0.1:3000 --out qa_robot_live --live
"""
from __future__ import annotations

import argparse
import json
import re
import time
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

PAGES = [
    ("SYS-01", "Overview", "M01_EXECUTIVE"),
    ("SYS-02", "Work Control", "M03_WORK"),
    ("SYS-03", "Asset Control", "M09_ASSETS"),
    ("SYS-04", "Radar Center", "M16_SELF_HEALTH"),
    ("SYS-05", "Live Trace", "M14_AGENT_LIVE_TRACE"),
    ("SYS-06", "Master Architecture", "M08_ARCHITECTURE"),
]

MUTATION_INIT_JS = """
window.__mut = 0;
new MutationObserver(m => { window.__mut += m.length; })
  .observe(document, {subtree: true, childList: true, attributes: true, characterData: true});
"""

COLLECT_JS = """
(scope) => {
  const sel = 'button, [role=button], [role=tab], a[href], select, input[type=checkbox]';
  const out = [];
  const seen = {};
  for (const el of document.querySelectorAll(sel)) {
    const inSide = !!el.closest('nav, aside, [data-sidebar]');
    if (scope === 'main' && inSide) continue;
    if (scope === 'side' && !inSide) continue;
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    if (r.width < 4 || r.height < 4 || st.visibility === 'hidden' || st.display === 'none') continue;
    let label = (el.getAttribute('aria-label') || el.innerText || el.title || el.value || el.tagName).trim();
    label = label.replace(/\\s+/g, ' ').slice(0, 70);
    seen[label] = (seen[label] || 0) + 1;
    const isTab = el.getAttribute('role') === 'tab' || !!el.closest('[role=tablist]');
    const active = el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'page';
    out.push({
      label, nth: seen[label] - 1, tag: el.tagName.toLowerCase(), is_tab: isTab, active,
      disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true'
    });
  }
  return out;
}
"""

FIND_JS = """
([scope, label, nth]) => {
  for (const old of document.querySelectorAll('[data-robot-target]')) {
    old.removeAttribute('data-robot-target');
  }
  const sel = 'button, [role=button], [role=tab], a[href], select, input[type=checkbox]';
  let k = 0;
  for (const el of document.querySelectorAll(sel)) {
    const inSide = !!el.closest('nav, aside, [data-sidebar]');
    if (scope === 'main' && inSide) continue;
    if (scope === 'side' && !inSide) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    let l = (el.getAttribute('aria-label') || el.innerText || el.title || el.value || el.tagName).trim();
    l = l.replace(/\\s+/g, ' ').slice(0, 70);
    if (l !== label) continue;
    if (k === nth) { el.setAttribute('data-robot-target', '1'); return true; }
    k += 1;
  }
  return false;
}
"""

UI_STATE_JS = """
() => {
  const mainEl = document.querySelector('main') || document.body;
  const sideEl = document.querySelector('aside, nav, [data-sidebar]');
  const dialogs = document.querySelectorAll('[role=dialog], [aria-modal=true]').length;
  const theme = document.documentElement.getAttribute('data-theme') || document.documentElement.className;
  const fullText = (mainEl.innerText || '').replace(/\\s+/g, ' ');
  const textSig = fullText.slice(0, 1500) + '|' + fullText.slice(-1500);
  const sideW = sideEl ? Math.round(sideEl.getBoundingClientRect().width) : 0;
  const sideLen = sideEl ? sideEl.innerHTML.length : 0;
  return { hash: location.hash, main_text: textSig, main_len: mainEl.innerHTML.length, side_w: sideW, side_len: sideLen, dialogs, theme };
}
"""


def build_mode_init_js(live: bool) -> str:
    cfg = {
        "mode": "LIVE" if live else "MOCK",
        "baseUrl": "http://127.0.0.1:8001",
        "apiKey": "",
        "bearerToken": "",
        "staleThresholdSeconds": 300,
    }
    raw = json.dumps(cfg)
    return f"localStorage.setItem('ronsho_aios_adapter_config_v2', {json.dumps(raw)});"


class Probe:
    """Collects real JS errors, HTTP >= 400 failures, and intercepted write calls."""

    def __init__(self, page: Page) -> None:
        self.errors: list[str] = []
        self.gets: list[str] = []
        self.bad: list[str] = []
        self.writes: list[str] = []
        self.dialogs: list[str] = []
        page.on("console", self._on_console)
        page.on("pageerror", lambda e: self.errors.append(f"pageerror: {e}"[:200]))
        page.on("response", self._on_response)
        page.on("dialog", self._on_dialog)
        page.route("**/*", self._on_route)

    def reset(self) -> None:
        for bucket in (self.errors, self.gets, self.bad, self.writes, self.dialogs):
            bucket.clear()

    def _on_console(self, msg) -> None:
        if msg.type != "error":
            return
        txt = msg.text[:200]
        if "net::ERR_FAILED" in txt or "ERR_ABORTED" in txt:
            return
        self.errors.append(txt)

    def _on_response(self, resp) -> None:
        if resp.request.method == "GET" and "/assets/" not in resp.url:
            self.gets.append(resp.url)
        if resp.status >= 400:
            self.bad.append(f"{resp.status} {resp.request.method} {resp.url}"[:200])

    def _on_dialog(self, dialog) -> None:
        self.dialogs.append(dialog.message[:120])
        dialog.dismiss()

    def _on_route(self, route) -> None:
        req = route.request
        if req.method in ("GET", "HEAD", "OPTIONS"):
            route.continue_()
            return
        self.writes.append(f"{req.method} {req.url}"[:200])
        route.fulfill(
            status=200,
            content_type="application/json",
            body='{"ok": true, "robot": true}',
        )


def open_page(page: Page, base: str, module_id: str, live: bool) -> None:
    target = f"{base}/#/{module_id}"
    if page.url == target:
        page.reload(wait_until="domcontentloaded")
    else:
        page.goto(target, wait_until="domcontentloaded")
        page.reload(wait_until="domcontentloaded")
    page.wait_for_timeout(1200 if live else 650)


def baseline_mutations(page: Page) -> int:
    before = page.evaluate("window.__mut")
    page.wait_for_timeout(700)
    return page.evaluate("window.__mut") - before


def ui_changed(before: dict, after: dict) -> bool:
    if before["main_text"] != after["main_text"]:
        return True
    if abs(before["main_len"] - after["main_len"]) > 10:
        return True
    if before["side_w"] != after["side_w"] or before["dialogs"] != after["dialogs"]:
        return True
    if abs(before.get("side_len", 0) - after.get("side_len", 0)) > 10:
        return True
    return before["theme"] != after["theme"]


def classify(probe: Probe, scope: str, mut_delta: int, base_rate: int, before: dict, after: dict) -> str:
    if probe.errors:
        return "ERROR_CONSOLE"
    if probe.bad:
        return "FAIL_HTTP"
    if probe.writes:
        return "WIRED_WRITE"
    if probe.dialogs:
        return "OK_DIALOG"
    if before["hash"] != after["hash"]:
        return "OK_NAVIGATE"
    if ui_changed(before, after):
        return "OK_CHANGE"
    if scope == "main" and (mut_delta > base_rate * 1.5 + 3 or probe.gets):
        return "OK_CHANGE"
    return "NO_EFFECT"


def interact_control(page: Page, scope: str, item: dict) -> tuple[bool, str]:
    loc = page.locator("[data-robot-target='1']").first
    for attempt in range(2):
        try:
            if loc.count() == 0:
                if attempt == 0 and page.evaluate(FIND_JS, [scope, item["label"], item["nth"]]):
                    continue
                return True, "NOT_FOUND_AFTER_RELOAD"
            if loc.is_disabled(timeout=4000):
                return True, "SKIP_DISABLED"
            if item["tag"] == "select":
                opts = loc.locator("option").count()
                if opts < 2:
                    return True, "SKIP_SINGLE_OPTION"
                cur = loc.evaluate("el => el.selectedIndex")
                loc.select_option(index=1 if cur == 0 else 0, timeout=4000)
                return True, ""
            loc.click(timeout=4000)
            return True, ""
        except Exception as exc:  # noqa: BLE001
            if attempt == 0 and loc.count() == 0 and page.evaluate(FIND_JS, [scope, item["label"], item["nth"]]):
                continue
            return False, str(exc).splitlines()[0][:160]
    return True, "NOT_FOUND_AFTER_RELOAD"


def click_one(page: Page, probe: Probe, scope: str, item: dict, base_rate: int) -> dict:
    if not page.evaluate(FIND_JS, [scope, item["label"], item["nth"]]):
        return {**item, "result": "NOT_FOUND_AFTER_RELOAD"}
    if item["disabled"]:
        return {**item, "result": "SKIP_DISABLED"}
    if item.get("active"):
        return {**item, "result": "SKIP_ACTIVE"}
    probe.reset()
    before = page.evaluate(UI_STATE_JS)
    mut_before = page.evaluate("window.__mut")
    pages_before = len(page.context.pages)
    ok, detail = interact_control(page, scope, item)
    if not ok:
        return {**item, "result": "CLICK_BLOCKED", "detail": detail}
    if detail.startswith("SKIP_") or detail == "NOT_FOUND_AFTER_RELOAD":
        return {**item, "result": detail}
    page.wait_for_timeout(700)
    opened_new_tab = len(page.context.pages) > pages_before
    for extra_page in list(page.context.pages)[pages_before:]:
        try:
            extra_page.close()
        except Exception:  # noqa: BLE001
            pass
    after = page.evaluate(UI_STATE_JS)
    mut_delta = page.evaluate("window.__mut") - mut_before
    result = "OK_NEW_TAB" if opened_new_tab and not probe.errors and not probe.bad else classify(probe, scope, mut_delta, base_rate, before, after)
    return {
        **item,
        "result": result,
        "mut": mut_delta,
        "hash_after": after["hash"],
        "errors": probe.errors[:3],
        "writes": probe.writes[:2],
        "http_bad": probe.bad[:3],
    }


def run_page(page: Page, probe: Probe, base: str, code: str, name: str, mod: str, out: Path, live: bool) -> dict:
    probe.reset()
    open_page(page, base, mod, live)
    load_errors = list(probe.errors)
    load_bad = list(probe.bad)
    page.screenshot(path=str(out / f"{code}_load.png"), full_page=True)
    items = page.evaluate(COLLECT_JS, "main")[:90]
    base_rate = baseline_mutations(page)
    results = []
    for item in items:
        open_page(page, base, mod, live)
        results.append(click_one(page, probe, "main", item, base_rate))
    return {
        "code": code,
        "name": name,
        "module": mod,
        "load_errors": load_errors,
        "load_http_bad": load_bad,
        "controls": len(items),
        "baseline_mut": base_rate,
        "results": results,
    }


def run_sidebar(page: Page, probe: Probe, base: str, out: Path, live: bool) -> dict:
    open_page(page, base, "M01_EXECUTIVE", live)
    page.screenshot(path=str(out / "SIDEBAR_load.png"))
    items = page.evaluate(COLLECT_JS, "side")[:40]
    items.sort(key=lambda x: 1 if "Collapse" in x["label"] else 0)
    results = []
    for item in items:
        lbl = item["label"]
        need_alt = "Overview" in lbl or "Home" in lbl or lbl in ("SYS", "RONSHO-CENTER")
        start_mod = "M08_ARCHITECTURE" if need_alt else "M01_EXECUTIVE"
        open_page(page, base, start_mod, live)
        test_item = {**item, "active": False} if need_alt else item
        results.append(click_one(page, probe, "side", test_item, 0))
    return {"code": "SIDEBAR", "name": "Sidebar", "controls": len(items), "results": results}


def summarize(report: list[dict]) -> tuple[dict, list[dict]]:
    summary: dict = {}
    broken: list[dict] = []
    bad_pat = re.compile(r"^(ERROR_CONSOLE|FAIL_HTTP|CLICK_BLOCKED|NO_EFFECT)$")
    for page_rep in report:
        counts: dict = {}
        for res in page_rep["results"]:
            r = res["result"]
            counts[r] = counts.get(r, 0) + 1
            if bad_pat.match(r):
                broken.append({
                    "page": page_rep["code"],
                    "label": res["label"],
                    "result": r,
                    "error": "; ".join(res.get("errors", []) + res.get("http_bad", [])) or res.get("detail", ""),
                })
        summary[page_rep["code"]] = counts
    return summary, broken


def write_markdown(out: Path, mode: str, summary: dict, report: list[dict]) -> None:
    lines = [
        f"# UI Click Robot Report ({mode})",
        "",
        "| Trang | Nút | Kết quả | Lỗi |",
        "| :--- | :--- | :--- | :--- |",
    ]
    for page_rep in report:
        for res in page_rep["results"]:
            err = " / ".join(res.get("errors", []) + res.get("http_bad", [])) or res.get("detail", "")
            lbl = res["label"].replace("|", "/")
            lines.append(f"| {page_rep['code']} | {lbl} | {res['result']} | {err.replace('|', '/')} |")
    (out / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:3000")
    ap.add_argument("--out", default="qa_robot_out")
    ap.add_argument("--only", default="")
    ap.add_argument("--live", action="store_true")
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    mode = "LIVE" if args.live else "MOCK"
    report = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            channel="chrome",
            headless=True,
            args=["--disable-gpu", "--no-sandbox"],
        )
        def new_isolated_page():
            ctx = browser.new_context(viewport={"width": 1440, "height": 900})
            pg = ctx.new_page()
            pg.add_init_script(build_mode_init_js(args.live))
            pg.add_init_script(MUTATION_INIT_JS)
            return ctx, pg, Probe(pg)

        if not args.only or "SIDEBAR" in args.only.split(","):
            ctx, page, probe = new_isolated_page()
            try:
                report.append(run_sidebar(page, probe, args.base, out, args.live))
            finally:
                ctx.close()
        for code, name, mod in PAGES:
            if args.only and code not in args.only.split(","):
                continue
            ctx, page, probe = new_isolated_page()
            try:
                report.append(run_page(page, probe, args.base, code, name, mod, out, args.live))
            finally:
                ctx.close()
        browser.close()
    summary, broken = summarize(report)
    payload = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "mode": mode,
        "base": args.base,
        "summary": summary,
        "broken_count": len(broken),
        "broken_controls": broken,
        "pages": report,
    }
    (out / "report.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    write_markdown(out, mode, summary, report)
    print(json.dumps({"mode": mode, "broken_count": len(broken), "summary": summary}, ensure_ascii=False, indent=2))
    return 1 if broken else 0


if __name__ == "__main__":
    raise SystemExit(main())
