import React, { useMemo, useState } from 'react';
import { ChevronRight, Lock, ShieldCheck } from 'lucide-react';
import { formatNullableMetric } from '../data/adapter';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  EvidenceLedgerCard,
  OneNextActionStrip,
  ReportMasthead,
  SpotlightCard,
  VerdictHero,
} from '../components/editorial/EditorialKit';
import { AuthorityGateBanner, EmptyState, StatusIndicator } from '../components/ui/Primitives';

export const M05SafetyLocks: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selectEntity, navigate } = useControlCenter();
  const { counts, locks, conflictLogs } = snapshot;

  const [ledgerView, setLedgerView] = useState<'LOCKS' | 'POLICIES' | 'CONFLICTS'>('LOCKS');
  const [searchText, setSearchText] = useState('');

  const sixPolicies = useMemo(
    () => [
      {
        id: 'P1',
        name: 'Identity & Actor Receipt',
        status: 'UNVERIFIED',
        detail: bi('Actor receipt từ allocator thật hiện là UNKNOWN (GAP05).', 'Real allocator actor receipt is currently UNKNOWN (GAP05).'),
      },
      {
        id: 'P2',
        name: 'Scoped File Allowlist',
        status: 'CONTRACT_ONLY',
        detail: bi('Chỉ ghi trong scope_files của Work contract; chưa test E2E.', 'Writes restricted to Work scope_files contract; E2E pending.'),
      },
      {
        id: 'P3',
        name: 'Fencing Token & Epoch Sync',
        status: 'CONTRACT_ONLY',
        detail: bi('Chặn token cũ qua B06.verify_fenced_write & B04.sync_system_epoch.', 'Rejects stale tokens via B06.verify_fenced_write & B04.sync_system_epoch.'),
      },
      {
        id: 'P4',
        name: 'Human Sovereignty (Master C1)',
        status: 'CONFLICT_FAIL_CLOSED',
        detail: bi('GAP01: AGENTS.md §III (auto-ACCEPT) mâu thuẫn Master C1 — hệ thống fail-closed.', 'GAP01: AGENTS.md §III auto-ACCEPT conflicts with Master C1 — enforced fail-closed.'),
      },
      {
        id: 'P5',
        name: 'Budget & Retry Cap',
        status: 'CONTRACT_ONLY',
        detail: bi('Giới hạn số lần retry bounded trước khi đẩy sang DLQ (B10).', 'Enforces bounded retries before routing to DLQ (B10).'),
      },
      {
        id: 'P6',
        name: 'Kill Switch & Emergency Breaker',
        status: 'OFF_OBSERVED',
        detail: bi('GET :8001/health/pulse báo kill_switch_enabled = false; nút kích hoạt khóa trên UI.', 'GET :8001/health/pulse reports kill_switch_enabled = false; mutation locked on UI.'),
      },
    ],
    [bi]
  );

  const filteredConflicts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return conflictLogs;
    return conflictLogs.filter((c) => `${c.id} ${c.type} ${c.summary} ${c.workId}`.toLowerCase().includes(q));
  }, [conflictLogs, searchText]);

  return (
    <div className="space-y-6">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        code="RPT-05"
        category={bi('AN NINH & TƯỜNG LỬA · B03 FIREWALL & B06 LEASES', 'SECURITY & FIREWALL · B03 POLICY & B06 LEASES')}
        title={t('mod.M05_SAFETY_LOCKS.title')}
        scope={bi(
          'Đăng bộ khóa file FCFS, cơ chế Fencing Token, Tường lửa 6 chính sách B03 và Nhật ký xung đột. Không lộ bí mật và không cung cấp nút force-release trái quyền.',
          'FCFS file-lock registry, fencing-token verification, B03 6-policy firewall, and conflict log. Zero secret disclosure and zero unauthorized force-release controls.'
        )}
        summaryText={`RON-SHO RPT-05 Safety & Locks · Active Locks: ${counts.activeLocks} (FCFS unproven) · Kill Switch: ${counts.killSwitchEnabled ? 'ON' : 'OFF'} · Posture: FAIL-CLOSED · Conflicts: ${conflictLogs.length}`}
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="B03"
        verdictTitle={bi(
          'Trạng thái 0 khóa file (active_locks: 0) KHÔNG chứng minh cơ chế FCFS chống ghi đè đã vượt kiểm thử tranh chấp.',
          'Zero active locks (active_locks: 0) does NOT prove FCFS overwrite prevention has passed contention testing.'
        )}
        verdictBody={bi(
          'Tường lửa B03 đang ở thế FAIL-CLOSED do xung đột GAP01 (chính sách P4) và thiếu Actor Receipt thật (P1). Kill Switch quan sát là OFF (false) và mọi thao tác ghi bị khóa trên UI.',
          'B03 Lifecycle Firewall enforces FAIL-CLOSED due to GAP01 (Policy P4) and unverified allocator receipts (P1). Kill Switch is observed OFF (false) with all mutations locked.'
        )}
        metaItems={[
          { label: 'BLOCKS', value: 'B03 (DRIFT) · B06 (MATCH)' },
          { label: 'KILL SWITCH', value: counts.killSwitchEnabled ? 'ON (ENGAGED)' : 'OFF (FALSE)' },
          { label: 'SECRETS', value: 'REDACTED' },
        ]}
        primaryTile={{
          kicker: bi('TƯ THẾ AN NINH MẶC ĐỊNH', 'DEFAULT SAFETY POSTURE'),
          value: 'FAIL-CLOSED',
          subtext: bi('Chặn mọi mutation trái quyền cho tới khi đối soát GAP01', 'Blocks mutations until GAP01 & OW13 verified'),
        }}
        secondaryTile={{
          kicker: bi('ACTIVE FILE LOCKS', 'ACTIVE FILE LOCKS'),
          value: counts.activeLocks,
          subtext: bi('Chưa có bài test 2 actor OW09', 'Awaiting 2-actor contention test (OW09)'),
        }}
        tertiaryTile={{
          kicker: bi('KILL SWITCH (B03)', 'KILL SWITCH (B03)'),
          value: counts.killSwitchEnabled ? 'ENGAGED' : 'OFF',
          subtext: bi('Quan sát từ :8001/health/pulse', 'Observed from :8001/health/pulse'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('TUÂN THỦ 6 CHÍNH SÁCH B03', 'B03 6-POLICY FIREWALL COMPLIANCE')}
          subtitle={bi('1 chính sách quan sát OFF, 3 ở mức hợp đồng, 1 chưa xác minh, 1 xung đột fail-closed.', '1 observed OFF, 3 contract-only, 1 unverified receipt, 1 fail-closed conflict.')}
          centerValue={6}
          centerLabel="POLICIES"
          slices={[
            { label: bi('Hợp đồng (Chưa E2E)', 'Contract-Only'), value: 3, color: 'var(--data-cyan)' },
            { label: bi('Quan sát OFF (P6)', 'Observed OFF (P6)'), value: 1, color: 'var(--data-emerald)' },
            { label: bi('Chưa xác minh (P1)', 'Unverified (P1)'), value: 1, color: 'var(--accent-primary)' },
            { label: bi('Xung đột Fail-Closed (P4)', 'Conflict Fail-Closed (P4)'), value: 1, color: 'var(--data-coral)' },
          ]}
        />

        <EditorialHorizontalBarsCard
          title={bi('PHÂN BỔ SỰ KIỆN XUNG ĐỘT & AN NINH', 'CONFLICT & SAFETY EVENT SEVERITY')}
          subtitle={bi('Thống kê nhật ký xung đột chính sách, phạm vi và cảnh báo kiểm toán ghi nhận.', 'Breakdown of logged policy conflicts, scope denials, and audit alerts.')}
          items={[
            {
              id: 'conf-p0',
              label: bi('Sự kiện mức P0 (Chặn vận hành)', 'P0 Events (Operational Blockers)'),
              value: conflictLogs.filter((c) => c.severity === 'P0').length,
              maxValue: Math.max(1, conflictLogs.length),
              color: 'var(--data-coral)',
            },
            {
              id: 'conf-p1',
              label: bi('Sự kiện mức P1 (Cảnh báo kiểm toán)', 'P1 Events (Audit Warnings)'),
              value: conflictLogs.filter((c) => c.severity === 'P1').length,
              maxValue: Math.max(1, conflictLogs.length),
              color: 'var(--accent-primary)',
            },
            {
              id: 'locks-now',
              label: bi('Khóa file đang giữ (Active Leases)', 'Active File Leases'),
              value: counts.activeLocks,
              maxValue: 5,
              color: 'var(--data-emerald)',
            },
          ]}
        />
      </section>

      <AuthorityGateBanner
        title={bi('Ranh giới Bảo mật & Không Force-Release', 'Security Boundary & No Force-Release')}
        detail={bi(
          'Control Center không bao giờ hiển thị giá trị fencing token bí mật dạng thô và không gọi POST /health/file-lock/acquire, /release hay /health/kill-switch khi chưa có phiên xác thực server-side.',
          'Raw fencing tokens are never rendered, and POST /health/file-lock/acquire, /release, or /health/kill-switch stay locked without server-side authentication.'
        )}
        endpoint="POST /health/file-lock/acquire · /release · /health/kill-switch"
      />

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={bi('SỔ CÁI KHÓA FILE, 6 CHÍNH SÁCH B03 & NHẬT KÝ XUNG ĐỘT', 'LOCK REGISTRY, B03 POLICIES & CONFLICT LOG')}
        subtitle={bi('Theo dõi quyền sở hữu khóa trong worktree cô lập và đối chiếu nhật ký an ninh.', 'Inspect worktree lock leases, 6-policy firewall posture, and conflict history.')}
        filters={[
          { id: 'LOCKS', label: `Lock Registry (${locks.length})` },
          { id: 'POLICIES', label: `6 Policies B03 (6)` },
          { id: 'CONFLICTS', label: `Conflict Log (${conflictLogs.length})` },
        ]}
        activeFilter={ledgerView}
        onFilterChange={(id) => setLedgerView(id as 'LOCKS' | 'POLICIES' | 'CONFLICTS')}
        searchValue={ledgerView === 'CONFLICTS' ? searchText : undefined}
        onSearchChange={ledgerView === 'CONFLICTS' ? setSearchText : undefined}
      >
        {ledgerView === 'LOCKS' && (
          <div className="p-4 sm:p-5">
            {locks.length === 0 ? (
              <EmptyState
                title={bi('Hiện có 0 khóa file đang hoạt động (active_locks: 0)', 'Currently 0 Active File Locks (active_locks: 0)')}
                description={bi(
                  'Khi một Builder AI nhận lease hợp lệ từ B06.acquire_lease trong phiên thực thi, bảng này sẽ hiển thị phạm vi file (Scope), thứ tự FCFS, Work Owner, Actor ID, trạng thái Fencing (đã che bí mật) và TTL.',
                  'When a Builder AI acquires a valid lease from B06.acquire_lease, this table shows Scope, FCFS order, Work Owner, Actor ID, redacted Fencing verification, and TTL.'
                )}
                caution={bi(
                  'Cảnh báo kiểm toán (OW09): Trạng thái 0 lock KHÔNG đồng nghĩa cơ chế chống ghi đè đang hoạt động đúng. Cần chạy bài kiểm thử 2 actor cùng tranh chấp 1 tệp và từ chối stale token trong sandbox cô lập.',
                  'Audit Caution (OW09): 0 active locks does NOT prove overwrite protection works. Run a 2-actor contention + stale-token rejection test in an isolated sandbox.'
                )}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px] min-w-[700px]">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] font-mono-tech text-[11px] uppercase text-[var(--text-muted)]">
                      <th className="py-2.5 pr-3">FCFS #</th>
                      <th className="py-2.5 px-3">Scope Path</th>
                      <th className="py-2.5 px-3">Work Owner</th>
                      <th className="py-2.5 px-3">Actor</th>
                      <th className="py-2.5 px-3">Fencing</th>
                      <th className="py-2.5 px-3 text-right">TTL</th>
                      <th className="py-2.5 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {locks.map((l) => (
                      <tr
                        key={l.id}
                        onClick={() => selectEntity({ type: 'LOCK', id: l.id }, true)}
                        className="hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        <td className="py-2.5 pr-3 font-mono-tech">#{l.fcfsOrder}</td>
                        <td className="py-2.5 px-3 font-mono-tech text-[var(--text-primary)]">{l.scopePath}</td>
                        <td className="py-2.5 px-3 font-mono-tech text-[var(--accent-kicker)]">{l.workOwnerId}</td>
                        <td className="py-2.5 px-3">{l.actorId}</td>
                        <td className="py-2.5 px-3 font-mono-tech text-[var(--text-muted)]">REDACTED</td>
                        <td className="py-2.5 px-3 text-right font-mono-tech tabular-nums">
                          {formatNullableMetric(l.ttlSeconds, 's')}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <StatusIndicator label={l.status} level={l.status === 'ACTIVE' ? 'accent' : 'warning'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {ledgerView === 'POLICIES' && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sixPolicies.map((pol) => {
              const level =
                pol.status === 'CONFLICT_FAIL_CLOSED'
                  ? 'critical'
                  : pol.status === 'OFF_OBSERVED'
                    ? 'nominal'
                    : 'warning';
              return (
                <SpotlightCard
                  key={pol.id}
                  onClick={() => selectEntity({ type: 'BLOCK', id: 'B03' }, true)}
                  className="p-4 space-y-2"
                >
                  <div className="font-mono-tech text-[11.5px] font-bold text-[var(--text-primary)]">
                    {pol.id} · {pol.name}
                  </div>
                  <StatusIndicator label={pol.status} level={level} />
                  <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{pol.detail}</p>
                </SpotlightCard>
              );
            })}
          </div>
        )}

        {ledgerView === 'CONFLICTS' && (
          <div className="divide-y divide-[var(--border-hairline)]">
            {filteredConflicts.map((log) => (
              <button
                key={log.id}
                type="button"
                onClick={() => selectEntity({ type: 'WORK', id: log.workId }, true)}
                className="w-full p-4 text-left hover:bg-[var(--bg-hover)] transition-colors space-y-1.5 flex flex-col"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">{log.id}</strong> · {log.type}
                  </span>
                  <StatusIndicator
                    label={log.severity}
                    level={log.severity === 'P0' ? 'critical' : 'warning'}
                  />
                </div>
                <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed">{log.summary}</p>
                <div className="font-mono-tech text-[11px] text-[var(--text-muted)] flex items-center justify-between gap-2">
                  <span>Work: {log.workId} · {log.timestamp}</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </div>
              </button>
            ))}
            <div className="px-4 py-3 bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-[12px] text-[var(--text-secondary)]">
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--data-emerald)] shrink-0" />
                <span>{bi('Không lộ bí mật / fencing token trên giao diện.', 'Zero raw secrets or fencing tokens exposed in UI.')}</span>
              </span>
              <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            </div>
          </div>
        )}
      </EvidenceLedgerCard>

      {/* LAYER 5 · ONE NEXT ACTION */}
      <OneNextActionStrip
        directive={bi(
          'Chạy bài kiểm thử tranh chấp 2 actor & từ chối stale token trong sandbox cô lập (OW09)',
          'Execute isolated 2-actor lock contention & stale-token rejection test (OW09)'
        )}
        detail={bi(
          'Đồng thời kiểm tra facade drift của B03 (Lifecycle Firewall) để xác nhận 6 chính sách khớp mã nguồn.',
          'Also audit B03 Lifecycle Firewall facade drift to ensure all 6 policies match runtime code.'
        )}
        primaryAction={{
          label: bi('Xem Hợp đồng OW09 (M10)', 'Open OW09 Contract (M10)'),
          onClick: () => navigate('M10_KNOWLEDGE', { type: 'WORKFLOW', id: 'OW09' }, true),
        }}
        secondaryAction={{
          label: bi('Inspect B03 (DRIFT)', 'Inspect B03 (DRIFT)'),
          onClick: () => selectEntity({ type: 'BLOCK', id: 'B03' }, true),
        }}
      />
    </div>
  );
};
