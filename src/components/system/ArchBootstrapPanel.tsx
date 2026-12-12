import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw, ShieldCheck, Terminal } from 'lucide-react';

const FAIL_CLOSED_STEPS = [
  '1. Định danh (Identity Check-in): Mọi AI phải điểm danh rõ nền tảng & phiên làm việc.',
  '2. Ràng buộc Work ID (LAW-07): Cấm sửa file nếu thiếu Work ID hợp lệ đang mở.',
  '3. Kiểm tra Chủ sở hữu (Single-Owner): Khớp owner & lease còn hạn trước khi chạy.',
  '4. Khóa File FCFS (B03): Chiếm khóa trước khi ghi, chống đụng độ giữa 2 AI.',
  '5. Kiểm tra Kill Switch: Hệ thống khóa khẩn cấp sẽ chặn toàn bộ lệnh ghi ngay lập tức.',
  '6. Tách bạch Builder ≠ Verifier (GP-07): Builder dừng ở DONE, Verifier khác họ mới được ký VERIFIED.',
];

const TECH_APIS = [
  { label: 'Shift Board Snapshot', path: '/health/shift-board', desc: 'Toàn bộ Work, Locks & đếm trạng thái' },
  { label: 'Bootstrap Packet', path: '/control-tower/bootstrap-packet', desc: 'Phiếu cấp quyền Fail-Closed cho AI' },
  { label: 'Gatus 3 Đèn Trạng Thái', path: '/health/gatus-status', desc: 'Bridge :8001 · AIOS Stability · Ollama' },
  { label: 'Agent Traces Recent', path: '/traces/recent?limit=30', desc: '30 dấu vết thực thi mới nhất' },
  { label: 'Wire Log DLP', path: '/health/wire-log?limit=30', desc: 'Nhật ký luồng gọi HTTP/MCP' },
  { label: 'Bridge Health Pulse', path: '/health/pulse', desc: '4-Hop Dual Probe · OEE 24h · Incidents' },
] as const;

export const ArchBootstrapPanel: React.FC = () => {
  const [actorId, setActorId] = useState('GEMINI_WEB');
  const [action, setAction] = useState('WRITE_CODE');
  const [packet, setPacket] = useState<Record<string, unknown> | null>(null);
  const [activeEndpoint, setActiveEndpoint] = useState<string>('/control-tower/bootstrap-packet');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runProbe = useCallback(async (url: string) => {
    setLoading(true);
    setError(null);
    setActiveEndpoint(url);
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as Record<string, unknown>;
      setPacket(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBootstrap = useCallback(() => {
    const url = `/control-tower/bootstrap-packet?actor_id=${encodeURIComponent(actorId)}&action=${encodeURIComponent(action)}`;
    return runProbe(url);
  }, [actorId, action, runProbe]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  return (
    <div className="space-y-4">
      {/* 6 Fail-Closed Steps + Interactive Tester */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--text-primary)]">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Hợp đồng Khởi động Fail-Closed 6 bước &amp; Giả lập Quyền AI</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={actorId}
              onChange={(e) => setActorId(e.target.value)}
              className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] font-mono-tech text-[var(--text-primary)]"
            >
              {['GEMINI_WEB', 'ANTIGRAVITY_EXEC', 'CHATGPT_WEB', 'CLAUDE_EXEC', 'CODEX_EXEC', 'KILO_EXEC'].map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value)}
              className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] font-mono-tech text-[var(--text-primary)]"
            >
              <option value="WRITE_CODE">WRITE_CODE</option>
              <option value="READ_ONLY">READ_ONLY</option>
              <option value="EXEC_CMD">EXEC_CMD</option>
            </select>
            <button
              type="button"
              onClick={() => void loadBootstrap()}
              disabled={loading}
              className="h-7 px-3 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Kiểm thử Bootstrap</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11.5px] text-[var(--text-secondary)]">
          {FAIL_CLOSED_STEPS.map((s) => (
            <div
              key={s}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5"
            >
              {s}
            </div>
          ))}
        </div>
      </div>

      {/* 6 Technical API Tools */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--text-primary)]">
          <Terminal className="w-4 h-4 text-[var(--accent-kicker)]" />
          <span>6 Công cụ Kỹ thuật &amp; API Raw (Bridge :8001)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {TECH_APIS.map((api) => (
            <div
              key={api.path}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 flex items-center justify-between gap-2 hover:border-[var(--accent-primary)] transition-colors"
            >
              <button
                type="button"
                onClick={() => void runProbe(api.path)}
                className="text-left min-w-0 flex-1 cursor-pointer"
              >
                <div className="text-[11.5px] font-bold text-[var(--text-primary)] truncate">{api.label}</div>
                <div className="font-mono-tech text-[10px] text-[var(--accent-kicker)] truncate">{api.path}</div>
                <div className="text-[10px] text-[var(--text-muted)] truncate">{api.desc}</div>
              </button>
              <a
                href={api.path}
                target="_blank"
                rel="noopener noreferrer"
                title="Mở JSON raw tab mới"
                className="p-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] shrink-0"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-[12px] text-red-400">
          Lỗi gọi {activeEndpoint}: {error}
        </div>
      )}

      {packet && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
          <div className="text-[10.5px] font-mono-tech uppercase text-[var(--text-muted)] mb-1.5">
            Kết quả thực tế: GET {activeEndpoint}
          </div>
          <pre className="max-h-[300px] overflow-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-[11px] font-mono-tech text-[var(--text-primary)] leading-relaxed">
            {JSON.stringify(packet, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
