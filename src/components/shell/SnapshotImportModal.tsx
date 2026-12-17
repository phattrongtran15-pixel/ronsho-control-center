import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Database, Plug, Upload, X } from 'lucide-react';
import { useControlCenter } from '../../state/ControlCenterContext';

export const SnapshotImportModal: React.FC = () => {
  const {
    snapshot,
    importModalOpen,
    setImportModalOpen,
    importSnapshotJson,
    switchToDemoMode,
    connectToEndpoint,
    isRefreshing,
  } = useControlCenter();

  const [tab, setTab] = useState<'DEMO' | 'IMPORT' | 'CONNECTED'>(
    snapshot.meta.dataMode === 'CONNECTED' ? 'CONNECTED' : 'DEMO'
  );
  const [jsonInput, setJsonInput] = useState('');
  const [endpointUrl, setEndpointUrl] = useState(snapshot.meta.connectedBaseUrl || 'http://127.0.0.1:8001');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; message: string } | null>(null);

  useEffect(() => { if (!importModalOpen) return; const onK = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); setImportModalOpen(false); } }; window.addEventListener('keydown', onK, true); return () => window.removeEventListener('keydown', onK, true); }, [importModalOpen, setImportModalOpen]);

  if (!importModalOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setJsonInput(text);
      const res = importSnapshotJson(text, file.name);
      if (res.ok) {
        setFeedback({ type: 'ok', message: `Đã nạp thành công tệp snapshot "${file.name}" vào chế độ IMPORTED.` });
      } else {
        setFeedback({ type: 'error', message: res.error || 'Không thể nạp tệp JSON.' });
      }
    };
    reader.readAsText(file);
  };

  const handlePasteImport = () => {
    if (!jsonInput.trim()) {
      setFeedback({ type: 'error', message: 'Vui lòng dán nội dung JSON snapshot trước khi nạp.' });
      return;
    }
    const res = importSnapshotJson(jsonInput, 'Pasted JSON Snapshot');
    if (res.ok) {
      setFeedback({ type: 'ok', message: 'Đã nạp snapshot JSON thành công (chế độ IMPORTED).' });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Dữ liệu JSON không hợp lệ.' });
    }
  };

  const handleConnect = async () => {
    setFeedback(null);
    const res = await connectToEndpoint(endpointUrl);
    if (res.ok) {
      setFeedback({ type: 'ok', message: `Kết nối thành công tới ${endpointUrl}/report.json (CONNECTED MODE).` });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Kết nối thất bại; giữ bản dữ liệu cũ có nhãn STALE.' });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quản lý nguồn dữ liệu, Demo Mode và Connected Mode"
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/70"
        onClick={() => setImportModalOpen(false)}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[var(--accent-orange)]" />
            <h2 className="font-display text-[20px] font-bold text-[var(--text-primary)]">
              Nguồn Dữ Liệu & Tách Biệt Demo / Connected Mode
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setImportModalOpen(false)}
            aria-label="Đóng hộp thoại nguồn dữ liệu"
            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 pt-3 gap-2">
          {[
            { id: 'DEMO' as const, label: '1. Demo Fixture (Audited)' },
            { id: 'IMPORT' as const, label: '2. Nhập JSON Snapshot' },
            { id: 'CONNECTED' as const, label: '3. Connected Mode (:8001)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setFeedback(null);
              }}
              className={`px-3.5 py-2 text-[13px] font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'border-[var(--accent-orange)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-[14px]">
          {/* Honest Environment Limitation Disclosure */}
          <div className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1.5 text-[13px]">
            <div className="flex items-center gap-2 font-semibold text-[var(--status-warn)]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Giới hạn môi trường trình duyệt (Không giả lập nguồn sống)</span>
            </div>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Môi trường Google AI Studio không truy cập được các cổng localhost (8001, 8791, 3000, 5174, 8798) hoặc thư mục Google Drive riêng tư. Khi chạy trực tiếp tại máy <span className="font-mono-tech">RON-LOCAL-NODE</span>, chuyển sang <strong>Connected Mode</strong> hoặc nhập tệp <span className="font-mono-tech">/report.json</span> / <span className="font-mono-tech">PHYSICAL_AUDIT.json</span>.
            </p>
          </div>

          {tab === 'DEMO' && (
            <div className="space-y-3">
              <p className="text-[var(--text-secondary)] leading-relaxed">
                Fixture DEMO hiện tại được xây dựng trung thực từ 3 tệp nguồn kiểm toán đính kèm (<span className="font-mono-tech">PHYSICAL_AUDIT.json</span>, <span className="font-mono-tech">WORKFLOW_CONTRACTS.json</span>, <span className="font-mono-tech">Master Blueprint v0.1-candidate</span>) tại Git HEAD <span className="font-mono-tech">6022531944</span>.
              </p>
              <ul className="space-y-1 text-[13px] text-[var(--text-secondary)] list-disc pl-5">
                <li>170 Work (54 DONE, 2 VERIFIED, 93 ACCEPTED, 21 HOLD/PENDING), tách riêng 50 mục hàng đợi kiểm định</li>
                <li>9 needs_ron · 9 AI sessions · 0 active locks · Pulse DEGRADED (in_flight=3, stuck=0)</li>
                <li>10 Core Blocks (4 MATCH_PREFIX, 4 DRIFT, 2 NO_EXPLICIT_PREFIX_FOUND), 8 Hub assets, 24 OW contracts</li>
              </ul>
              <button
                type="button"
                onClick={() => {
                  switchToDemoMode();
                  setFeedback({ type: 'ok', message: 'Đã khôi phục Demo Fixture chuẩn kiểm toán v0.1-candidate.' });
                }}
                className="px-4 py-2 text-[13px] font-semibold bg-[var(--accent-orange)] text-[#080A09] hover:opacity-90 transition-opacity"
              >
                Kích hoạt / Khôi phục Demo Fixture
              </button>
            </div>
          )}

          {tab === 'IMPORT' && (
            <div className="space-y-3">
              <p className="text-[13px] text-[var(--text-secondary)]">
                Chọn tệp <span className="font-mono-tech">report.json</span> từ Bridge 8001 hoặc <span className="font-mono-tech">PHYSICAL_AUDIT.json</span> từ máy cục bộ để nạp dữ liệu thực vào giao diện (hoàn toàn xử lý trên trình duyệt, không gửi dữ liệu ra ngoài).
              </p>
              <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] cursor-pointer text-[13px] font-medium text-[var(--text-primary)]">
                <Upload className="w-4 h-4 text-[var(--accent-orange)]" />
                <span>Chọn tệp JSON từ máy tính (.json)</span>
                <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="sr-only" />
              </label>

              <div>
                <label htmlFor="paste-json-snapshot" className="block text-[12px] font-mono-tech text-[var(--text-muted)] mb-1">
                  HOẶC DÁN TRỰC TIẾP JSON SNAPSHOT
                </label>
                <textarea
                  id="paste-json-snapshot"
                  rows={5}
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  placeholder='{"capture_at": "2026-11-28T14:00:00Z", "counts": {"works": 170, "needs_ron": 9, ...}}'
                  className="w-full p-3 font-mono-tech text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-orange)]"
                />
              </div>

              <button
                type="button"
                onClick={handlePasteImport}
                className="px-4 py-2 text-[13px] font-semibold bg-[var(--accent-orange)] text-[#080A09] hover:opacity-90 transition-opacity"
              >
                Nạp JSON Snapshot
              </button>
            </div>
          )}

          {tab === 'CONNECTED' && (
            <div className="space-y-3">
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                Kết nối đọc-chỉ tới endpoint Bridge 8001 hiện hữu (<span className="font-mono-tech">GET /report.json</span>). Không gọi các endpoint mutation (<span className="font-mono-tech">POST</span>) khi chưa xác thực contract và authority. Nếu kết nối thất bại, hệ thống giữ nguyên snapshot cũ và gắn nhãn <strong>STALE</strong>.
              </p>
              <div>
                <label htmlFor="connected-base-url" className="block text-[12px] font-mono-tech text-[var(--text-muted)] mb-1">
                  SANDBOX BASE URL
                </label>
                <input
                  id="connected-base-url"
                  type="url"
                  value={endpointUrl}
                  onChange={(e) => setEndpointUrl(e.target.value)}
                  className="w-full h-10 px-3 font-mono-tech text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-orange)]"
                />
              </div>
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => void handleConnect()}
                className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-semibold bg-[var(--accent-orange)] text-[#080A09] hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                <Plug className="w-4 h-4" />
                <span>{isRefreshing ? 'Đang kết nối GET /report.json...' : 'Kết nối đọc-chỉ (GET /report.json)'}</span>
              </button>
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className={`flex items-start gap-2.5 p-3 text-[13px] border ${
                feedback.type === 'ok'
                  ? 'bg-[var(--status-ok-bg)] border-[var(--status-ok)]/40 text-[var(--text-primary)]'
                  : 'bg-[var(--status-danger-bg)] border-[var(--status-danger)]/40 text-[var(--text-primary)]'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-[var(--status-ok)] mt-0.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[var(--status-danger)] mt-0.5 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
