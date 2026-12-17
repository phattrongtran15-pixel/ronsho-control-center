import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, Database, GitBranch, Lock, Radio, ShieldCheck, Terminal } from 'lucide-react';
import { useControlCenter } from '../../state/ControlCenterContext';

const CORE_FILES = [
  { path: 'runtime/bridge/mcp_session_workspace_registry.py', role: 'Lõi đăng bạ phiên phổ quát (mcp_session_workspaces), soi trùng 4 chiều, Radar đội hình, Khiên 409 & Khóa Git tuần tự' },
  { path: 'capabilities/tools/mcp_web_bootstrap_gate.py', role: 'Tháo khóa toàn cục sang khóa riêng từng phiên (RLock), tự nạp workspace/git/chat_name & trả collision_check trong bind_work' },
  { path: 'runtime/bridge/bridge_autodeploy_router.py', role: 'Chặn khởi động lại Bridge trả HTTP 409 khi còn AI chạy; mở cổng chỉ-đọc GET /a2a/bridge/fleet_radar & /sync_status' },
  { path: 'runtime/bridge/bridge_v2_verify_router.py', role: 'Mở cổng GET /api/v2/mcp/fleet đi cặp ngay cạnh /api/v2/mcp/bind_work để mọi AI và App soi đội hình tức thì' },
  { path: 'runtime/bridge/bridge_git_fts_router.py', role: 'Bọc lệnh Git commit qua git_operation_lock xuyên tiến trình, chống xung đột .git/index.lock khi nhiều AI chốt việc cùng lúc' },
  { path: 'tests/unit/test_mcp_session_workspace_registry.py', role: 'Bộ kiểm thử cô lập GP-04 (15 bài gộp 3 bộ) chứng minh 5 AI chạy song song không đá nhau, bắt đủ 4 kiểu xung đột & chặn 409' },
];

const CAPACITY_ROWS = [
  { layer: 'Đọc dữ liệu / Tra cứu / Gọi tool chỉ-đọc', before: '5–8 luồng (xếp hàng 1 khóa toàn cục)', current: '25–30 phiên song song (khóa riêng RLock)', scaleRule: 'Vượt 30 phiên thường trực: chạy nhiều tiến trình Uvicorn + tách đọc DB' },
  { layer: 'Ghi tệp / Sửa code khác vùng thư mục', before: '1 phiên/nền tảng (2 tab cùng loại đá nhau)', current: '4–6 phiên ghi song song (Worktree B06 + soi trùng 4 chiều)', scaleRule: 'Vượt 6 phiên ghi đồng thời: nâng kho trạng thái từ SQLite WAL sang PostgreSQL' },
  { layer: 'Commit Git & Khởi động lại Bridge :8001', before: 'Cắt ngang kết nối (CONNECTION_CLOSED) / lỗi index.lock', current: 'Khóa Git tuần tự + Khiên chặn reload HTTP 409', scaleRule: 'Tổ chức lớn: chuyển sang Rolling Reload 2 node (0 giây gián đoạn)' },
];

const VERIFY_CMD = '"C:\\Program Files\\RON-SHO MCP Bridge\\.venv\\Scripts\\python.exe" -m pytest -p no:cacheprovider -v tests/unit/test_mcp_session_workspace_registry.py tests/unit/test_mcp_web_lease_lifecycle_p0.py tests/unit/test_gpt_highlight_remediation.py';

export const ArchMcpBridgeDossier: React.FC = () => {
  const { navigate } = useControlCenter();
  const [copied, setCopied] = useState(false);
  const copyVerifyCmd = () => { if (typeof navigator !== 'undefined' && navigator.clipboard) { void navigator.clipboard.writeText(VERIFY_CMD); } setCopied(true); window.setTimeout(() => setCopied(false), 1800); };
  return (
    <div data-testid="sys07-mcp-bridge-dossier" className="space-y-4 pb-4">
      <div className="rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/8 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap"><span className="px-2 py-0.5 rounded bg-[var(--accent-primary)]/20 border border-[var(--accent-primary)]/45 font-mono-tech text-[10px] font-bold text-[var(--accent-kicker)]">POL-MCP-FLEET-01 · B01 / B02 / B06</span><span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 font-mono-tech text-[10px] font-bold text-emerald-400">GP-04: 15/15 PASS · LIVE :8001</span></div>
          <h3 className="text-[14px] font-bold text-[var(--text-primary)]">Hồ sơ Kiến trúc &amp; Bảo trì Cầu nối MCP Phổ quát Đa phiên</h3>
          <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">Thiết kế dùng chung cho mọi AI (Gemini Web, ChatGPT, Antigravity, Codex, Kilo, Claude) và cộng sự gọi chung 1 cổng MCP :8001 — tách biệt không gian làm việc, chống đè lệnh, chống đứt cầu khi đồng bộ và sẵn sàng mở rộng.</p>
        </div>
        <button type="button" data-compact-touch="true" onClick={() => { try { sessionStorage.setItem('ronsho_radar_initial_tab', 'FLEET_LOCKS'); } catch {} navigate('M16_SELF_HEALTH'); }} className="h-8 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"><Radio className="w-3.5 h-3.5" /><span>Xem Radar Sống (SYS-05)</span><ArrowUpRight className="w-3.5 h-3.5" /></button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-sky-500/40 bg-[var(--bg-canvas)] p-3 space-y-1"><div className="flex items-center gap-1.5 text-[11.5px] font-bold text-sky-400"><Lock className="w-3.5 h-3.5" /><span>1. Khóa Riêng Từng Phiên</span></div><p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">Thay khóa toàn cục _LOCK bằng RLock riêng từng phiên — nhiều AI và người dùng đọc dữ liệu song song không phải xếp hàng.</p></div>
        <div className="rounded-xl border border-emerald-500/40 bg-[var(--bg-canvas)] p-3 space-y-1"><div className="flex items-center gap-1.5 text-[11.5px] font-bold text-emerald-400"><ShieldCheck className="w-3.5 h-3.5" /><span>2. Soi Trùng 4 Chiều</span></div><p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">Tự bắt 4 kiểu đụng độ ngay khi nhận việc: trùng Work ID, trùng Demand (≥55%), chồng vùng thư mục và trùng khóa tệp FCFS.</p></div>
        <div className="rounded-xl border border-amber-500/40 bg-[var(--bg-canvas)] p-3 space-y-1"><div className="flex items-center gap-1.5 text-[11.5px] font-bold text-amber-400"><Radio className="w-3.5 h-3.5" /><span>3. Khiên Reload HTTP 409</span></div><p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">Trước khi restart Bridge :8001, tự quét phiên đang gọi lệnh và khóa đang giữ; nếu còn AI làm việc sẽ trả mã 409 báo đích danh.</p></div>
        <div className="rounded-xl border border-violet-500/40 bg-[var(--bg-canvas)] p-3 space-y-1"><div className="flex items-center gap-1.5 text-[11.5px] font-bold text-violet-400"><GitBranch className="w-3.5 h-3.5" /><span>4. Khóa Git Tuần Tự</span></div><p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">Bọc mọi thao tác commit qua git_operation_lock xuyên tiến trình, loại bỏ hoàn toàn lỗi hỏng chỉ mục .git/index.lock.</p></div>
      </div>
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
        <div className="px-3.5 py-2 bg-[var(--bg-elevated)]/55 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2"><span className="text-[12px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"><Database className="w-3.5 h-3.5 text-[var(--accent-kicker)]" /><span>Định mức Tải 1 Cổng MCP &amp; Ngưỡng Nâng Cấp (SQLite WAL → PostgreSQL)</span></span></div>
        <div className="overflow-x-auto"><table className="w-full text-left border-collapse text-[11.5px]"><thead className="bg-[var(--bg-surface)] text-[10px] uppercase text-[var(--text-muted)] border-b border-[var(--border-hairline)]"><tr><th className="py-2 px-3">Lớp tải</th><th className="py-2 px-3">Trước đây</th><th className="py-2 px-3">Hiện tại (SQLite WAL)</th><th className="py-2 px-3">Ngưỡng mở rộng</th></tr></thead><tbody className="divide-y divide-[var(--border-hairline)]">{CAPACITY_ROWS.map((r) => (<tr key={r.layer} className="hover:bg-[var(--bg-hover)]"><td className="py-2 px-3 font-semibold text-[var(--text-primary)]">{r.layer}</td><td className="py-2 px-3 text-[var(--text-muted)]">{r.before}</td><td className="py-2 px-3 text-emerald-400 font-medium">{r.current}</td><td className="py-2 px-3 text-[var(--text-secondary)]">{r.scaleRule}</td></tr>))}</tbody></table></div>
      </div>
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
        <div className="px-3.5 py-2 bg-[var(--bg-elevated)]/55 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2"><span className="text-[12px] font-bold text-[var(--text-primary)]">Danh bạ 6 Tệp Nguồn Cốt lõi &amp; Cổng Bảo trì</span><span className="font-mono-tech text-[10px] text-[var(--text-muted)]">docs/MCP_MULTI_SESSION_BRIDGE_RUNBOOK.md</span></div>
        <div className="divide-y divide-[var(--border-hairline)]">{CORE_FILES.map((f) => (<div key={f.path} className="px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 text-[11.5px]"><span className="font-mono-tech text-[11px] font-semibold text-[var(--accent-kicker)] break-all sm:shrink-0">{f.path}</span><span className="text-[var(--text-secondary)] sm:text-right">{f.role}</span></div>))}</div>
      </div>
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap"><span className="text-[11.5px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"><Terminal className="w-3.5 h-3.5 text-emerald-400" /><span>Lệnh kiểm thử bảo trì định kỳ (GP-04 · 15 bài test):</span></span><button type="button" data-compact-touch="true" onClick={copyVerifyCmd} className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">{copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}<span>{copied ? 'Đã chép lệnh' : 'Chép lệnh test'}</span></button></div>
        <pre className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[10.5px] text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all">{VERIFY_CMD}</pre>
      </div>
    </div>
  );
};
