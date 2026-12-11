import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { fetchBootstrapPacket } from '../../adapters/bridgeOpsClient';

const FAIL_CLOSED_STEPS = [
  '1. Định danh (Identity Check-in): Mọi AI phải điểm danh rõ nền tảng & phiên làm việc.',
  '2. Ràng buộc Work ID (LAW-07): Cấm sửa file nếu thiếu Work ID hợp lệ đang mở.',
  '3. Kiểm tra Chủ sở hữu (Single-Owner): Khớp owner & lease còn hạn trước khi chạy.',
  '4. Khóa File FCFS (B03): Chiếm khóa trước khi ghi, chống đụng độ giữa 2 AI.',
  '5. Kiểm tra Kill Switch: Hệ thống khóa khẩn cấp sẽ chặn toàn bộ lệnh ghi ngay lập tức.',
  '6. Tách bạch Builder ≠ Verifier (GP-07): Builder dừng ở DONE, Verifier khác họ mới được ký VERIFIED.',
];

export const ArchBootstrapPanel: React.FC = () => {
  const [packet, setPacket] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPacket = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBootstrapPacket();
      setPacket(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPacket();
  }, [loadPacket]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--text-primary)]">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Hợp đồng Khởi động Fail-Closed 6 bước (Góc nhìn AI)</span>
          </div>
          <button
            type="button"
            onClick={() => void loadPacket()}
            disabled={loading}
            className="h-8 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Chạy thử Bootstrap Packet</span>
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[12px] text-[var(--text-secondary)]">
          {FAIL_CLOSED_STEPS.map((s) => (
            <div
              key={s}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2"
            >
              {s}
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-[12px] text-red-400">
          Lỗi gọi GET /control-tower/bootstrap-packet: {error}
        </div>
      )}

      {packet && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
          <div className="text-[11px] font-mono-tech uppercase text-[var(--text-muted)] mb-2">
            Kết quả thực tế: GET /control-tower/bootstrap-packet
          </div>
          <pre className="max-h-[320px] overflow-auto rounded-lg bg-[#0b0e14] p-3 text-[11.5px] font-mono-tech text-emerald-300 leading-relaxed">
            {JSON.stringify(packet, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
