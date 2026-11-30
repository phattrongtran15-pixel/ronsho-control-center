import React, { useMemo, useState } from 'react';
import { ChevronRight, Lock, ShieldCheck } from 'lucide-react';
import { formatNullableMetric, formatVietnamTime } from '../data/adapter';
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
import { buildModuleSparkline24h } from '../components/editorial/sparkline';
import { MiniSparkline } from '../components/ui/Charts';
import { AuthorityGateBanner, EmptyState, StatusIndicator } from '../components/ui/Primitives';

export const M05SafetyLocks: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selectEntity, navigate } = useControlCenter();
  const { counts, locks, conflictLogs, gaps, meta } = snapshot;

  const isDemo = meta.dataMode === 'DEMO';
  const p0Gaps = gaps.filter((g) => g.severity === 'P0');
  const safetyEventCount = conflictLogs.length + p0Gaps.length;
  const safetyEvents24h = useMemo(
    () => buildModuleSparkline24h('safety_events', safetyEventCount, meta.captureAt),
    [safetyEventCount, meta.captureAt]
  );

  const [ledgerView, setLedgerView] = useState<'LOCKS' | 'POLICIES' | 'CONFLICTS'>('LOCKS');
  const [searchText, setSearchText] = useState('');

  const sixPolicies = useMemo(
    () => [
      {
        id: 'P1',
        name: bi('Định danh & Actor Receipt', 'Identity & Actor Receipt'),
        status: 'UNVERIFIED',
        detail: bi('Actor receipt từ allocator thật hiện là UNKNOWN (GAP05).', 'Real allocator actor receipt is currently UNKNOWN (GAP05).'),
      },
      {
        id: 'P2',
        name: bi('Phạm vi tệp được phép ghi', 'Scoped file allowlist'),
        status: 'CONTRACT_ONLY',
        detail: bi('Chỉ ghi trong scope_files của hợp đồng Work; chưa chạy E2E.', 'Writes restricted to Work scope_files contract; E2E pending.'),
      },
      {
        id: 'P3',
        name: bi('Fencing Token & Đồng bộ Epoch', 'Fencing Token & Epoch sync'),
        status: 'CONTRACT_ONLY',
        detail: bi('Chặn token cũ qua B06.verify_fenced_write & B04.sync_system_epoch.', 'Rejects stale tokens via B06.verify_fenced_write & B04.sync_system_epoch.'),
      },
      {
        id: 'P4',
        name: bi('Chủ quyền con người (Master C1)', 'Human Sovereignty (Master C1)'),
        status: 'CONFLICT_FAIL_CLOSED',
        detail: bi('GAP01: AGENTS.md §III (auto-ACCEPT) mâu thuẫn Master C1, hệ thống giữ Fail-Closed.', 'GAP01: AGENTS.md §III auto-ACCEPT conflicts with Master C1, enforced Fail-Closed.'),
      },
      {
        id: 'P5',
        name: bi('Giới hạn ngân sách & thử lại', 'Budget & retry cap'),
        status: 'CONTRACT_ONLY',
        detail: bi('Giới hạn số lần thử lại có trần trước khi đẩy sang DLQ (B10).', 'Enforces bounded retries before routing to DLQ (B10).'),
      },
      {
        id: 'P6',
        name: bi('Khóa khẩn & Cầu dao an toàn', 'Kill-Switch & emergency breaker'),
        status: 'OFF_OBSERVED',
        detail: isDemo
          ? bi('[Mẫu / Fixture] Bản chụp ghi kill_switch_enabled = false (chưa nối :8001); nút kích hoạt khóa trên UI.', '[Demo / Fixture] Snapshot records kill_switch_enabled = false (:8001 offline); mutation locked on UI.')
          : bi('GET :8001/health/pulse báo kill_switch_enabled = false; nút kích hoạt khóa trên UI.', 'GET :8001/health/pulse reports kill_switch_enabled = false; mutation locked on UI.'),
      },
    ],
    [bi, isDemo]
  );

  const filteredConflicts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return conflictLogs;
    return conflictLogs.filter((c) => `${c.id} ${c.type} ${c.summary} ${c.workId}`.toLowerCase().includes(q));
  }, [conflictLogs, searchText]);

  return (
    <div className="space-y-5">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        title={t('mod.M05_SAFETY_LOCKS.title')}
        scope={bi(
          'Đăng bộ khóa file FCFS, tường lửa 6 chính sách B03 và nhật ký xung đột, ẩn tuyệt đối bí mật.',
          'FCFS file-lock registry, B03 6-policy firewall, and conflict log with zero secret exposure.'
        )}
        summaryText={`RON-SHO Safety & Locks · P0 Gaps: ${p0Gaps.length} · Active Locks: ${counts.activeLocks} (FCFS unproven) · Kill Switch: ${counts.killSwitchEnabled ? 'ON' : 'OFF'} · Posture: FAIL-CLOSED`}
        primaryCta={{
          label: bi('Xử lý xung đột GAP01', 'Resolve GAP01 conflict'),
          onClick: () => navigate('M02_DECISIONS', { type: 'DECISION', id: 'DEC-001' }, true),
        }}
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="B03"
        verdictTitle={bi(
          `Hệ thống giữ Fail-Closed trước ${p0Gaps.length} lỗ hổng P0; 0 khóa file KHÔNG chứng minh FCFS đã vượt kiểm thử tranh chấp.`,
          `System holds Fail-Closed across ${p0Gaps.length} P0 gaps; zero active locks does NOT prove FCFS contention safety.`
        )}
        verdictBody={bi(
          'Tường lửa B03 đang chặn ghi sổ do xung đột GAP01 (chính sách P4) và thiếu Actor Receipt thật (P1). Khóa khẩn ở trạng thái Tắt và mọi thao tác ghi đều khóa trên giao diện.',
          'B03 Lifecycle Firewall enforces Fail-Closed due to GAP01 (Policy P4) and unverified allocator receipts (P1). Kill-Switch is Off and all write actions stay locked in UI.'
        )}
        metaItems={[
          { label: bi('Khối lõi', 'Core blocks'), value: 'B03 (DRIFT) · B06 (MATCH)', mono: true },
          {
            label: bi('Khóa khẩn', 'Kill-Switch'),
            value: counts.killSwitchEnabled ? bi('Đang bật', 'Engaged') : bi('Tắt (false)', 'Off (false)'),
          },
          { label: bi('Bí mật / Token', 'Secrets'), value: bi('Đã ẩn toàn bộ', 'Redacted') },
        ]}
        primaryTile={{
          kicker: bi('Tư thế an ninh mặc định', 'Default safety posture'),
          value: 'FAIL-CLOSED',
          tone: 'alert',
          chart: (
            <MiniSparkline
              data={safetyEvents24h}
              label={bi('Sự kiện', 'Events')}
              isFixture={isDemo}
              metricLabel={bi('Sự kiện P0', 'P0 events')}
              valueUnit={bi('sự kiện', 'events')}
              tone="alert"
              ariaLabel={bi(
                `Xu hướng 24 giờ sự kiện an ninh và lỗ hổng P0, hiện ghi nhận ${safetyEventCount} sự kiện`,
                `Last 24 hours safety and P0 conflict events trend, currently ${safetyEventCount}`
              )}
            />
          ),
          subtext: bi('Chặn mọi ghi sổ trái quyền cho tới khi xử lý GAP01 & OW13', 'Blocks unauthorized mutations until GAP01 & OW13 verified'),
          onClick: () => setLedgerView('CONFLICTS'),
        }}
        secondaryTile={{
          kicker: bi('Lỗ hổng P0 đang chặn', 'Blocking P0 gaps'),
          value: p0Gaps.length,
          tone: 'alert',
          subtext: bi(
            `Đồng bộ cảnh báo P0 · ${counts.activeLocks} khóa file hoạt động`,
            `Synced with P0 alerts · ${counts.activeLocks} active file locks`
          ),
          onClick: () => setLedgerView('CONFLICTS'),
        }}
        tertiaryTile={{
          kicker: bi('Khóa khẩn (Kill-Switch)', 'Kill-Switch (B03)'),
          value: counts.killSwitchEnabled ? bi('Bật', 'ON') : bi('Tắt', 'OFF'),
          tone: 'neutral',
          subtext: isDemo
            ? bi('[Mẫu / Fixture] Chưa nối :8001/health/pulse', '[Demo / Fixture] :8001/health/pulse offline')
            : bi('Quan sát từ :8001/health/pulse', 'Observed from :8001/health/pulse'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('Tuân thủ 6 chính sách tường lửa B03', 'B03 6-policy firewall compliance')}
          subtitle={bi('1 chính sách quan sát Tắt, 3 ở mức hợp đồng, 1 chưa xác minh, 1 xung đột Fail-Closed.', '1 observed Off, 3 contract-only, 1 unverified receipt, 1 Fail-Closed conflict.')}
          centerValue={6}
          centerLabel={bi('Chính sách', 'Policies')}
          slices={[
            { label: bi('Hợp đồng (Chưa E2E)', 'Contract-only'), value: 3, color: 'var(--data-cyan)' },
            { label: bi('Quan sát Tắt (P6)', 'Observed Off (P6)'), value: 1, color: 'var(--data-emerald)' },
            { label: bi('Chưa xác minh (P1)', 'Unverified (P1)'), value: 1, color: 'var(--accent-primary)' },
            { label: bi('Xung đột Fail-Closed (P4)', 'Conflict Fail-Closed (P4)'), value: 1, color: 'var(--data-coral)' },
          ]}
        />

        <EditorialHorizontalBarsCard
          title={bi('Phân bổ sự kiện xung đột & an ninh', 'Conflict & safety event severity')}
          subtitle={bi('Thống kê nhật ký xung đột chính sách, phạm vi và cảnh báo kiểm toán ghi nhận.', 'Breakdown of logged policy conflicts, scope denials, and audit alerts.')}
          items={[
            {
              id: 'conf-p0',
              label: bi('Sự kiện mức P0 (Chặn vận hành)', 'P0 events (Operational blockers)'),
              value: conflictLogs.filter((c) => c.severity === 'P0').length,
              maxValue: Math.max(1, conflictLogs.length),
              color: 'var(--data-coral)',
            },
            {
              id: 'conf-p1',
              label: bi('Sự kiện mức P1 (Cảnh báo kiểm toán)', 'P1 events (Audit warnings)'),
              value: conflictLogs.filter((c) => c.severity === 'P1').length,
              maxValue: Math.max(1, conflictLogs.length),
              color: 'var(--accent-primary)',
            },
            {
              id: 'locks-now',
              label: bi('Khóa file đang giữ (Active leases)', 'Active file leases'),
              value: counts.activeLocks,
              maxValue: 5,
              color: 'var(--data-emerald)',
            },
          ]}
        />
      </section>

      <AuthorityGateBanner
        title={bi('Ranh giới bảo mật & Không cưỡng chế mở khóa', 'Security boundary & no force-release')}
        detail={bi(
          'Control Center không bao giờ hiển thị giá trị fencing token dạng thô và không gọi POST /health/file-lock/acquire, /release hay /health/kill-switch khi chưa có xác thực phía máy chủ.',
          'Raw fencing tokens are never rendered, and POST /health/file-lock/acquire, /release, or /health/kill-switch stay locked without server-side authentication.'
        )}
        endpoint="POST /health/file-lock/acquire · /release · /health/kill-switch"
      />

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={bi('Sổ cái khóa file, 6 chính sách B03 & nhật ký xung đột', 'Lock registry, B03 policies & conflict log')}
        subtitle={bi('Theo dõi quyền sở hữu khóa trong worktree cô lập và đối chiếu nhật ký an ninh.', 'Inspect worktree lock leases, 6-policy firewall posture, and conflict history.')}
        filters={[
          { id: 'LOCKS', label: `${bi('Đăng bộ khóa', 'Lock registry')} (${locks.length})` },
          { id: 'POLICIES', label: `${bi('6 chính sách B03', '6 B03 policies')} (6)` },
          { id: 'CONFLICTS', label: `${bi('Nhật ký xung đột', 'Conflict log')} (${conflictLogs.length})` },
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
                title={bi('Hiện có 0 khóa file đang hoạt động (active_locks: 0)', 'Currently 0 active file locks (active_locks: 0)')}
                description={bi(
                  'Khi một Builder AI nhận lease hợp lệ từ B06.acquire_lease trong phiên thực thi, bảng này hiển thị đường dẫn phạm vi, thứ tự FCFS, Work Owner, Actor ID, trạng thái Fencing (đã ẩn bí mật) và TTL.',
                  'When a Builder AI acquires a valid lease from B06.acquire_lease, this table shows Scope, FCFS order, Work Owner, Actor ID, redacted Fencing verification, and TTL.'
                )}
                caution={bi(
                  'Cảnh báo kiểm toán (OW09): Trạng thái 0 lock KHÔNG đồng nghĩa cơ chế chống ghi đè đang hoạt động đúng. Cần chạy kiểm thử 2 tác nhân cùng tranh chấp 1 tệp và từ chối stale token trong sandbox cô lập.',
                  'Audit caution (OW09): 0 active locks does NOT prove overwrite protection works. Run a 2-actor contention and stale-token rejection test in an isolated sandbox.'
                )}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px] min-w-[700px]">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] text-[12.5px] font-semibold text-[var(--text-muted)]">
                      <th className="py-2.5 pr-3">FCFS #</th>
                      <th className="py-2.5 px-3">{bi('Đường dẫn phạm vi', 'Scope path')}</th>
                      <th className="py-2.5 px-3">{bi('Chủ Work', 'Work owner')}</th>
                      <th className="py-2.5 px-3">{bi('Tác nhân', 'Actor')}</th>
                      <th className="py-2.5 px-3">Fencing</th>
                      <th className="py-2.5 px-3 text-right">TTL</th>
                      <th className="py-2.5 pl-3 text-right">{bi('Trạng thái', 'Status')}</th>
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
                        <td className="py-2.5 px-3 text-right tabular-nums">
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
                  <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                    <span className="font-mono-tech text-[12.5px] text-[var(--accent-kicker)] mr-1.5">{pol.id}</span>
                    {pol.name}
                  </div>
                  <StatusIndicator label={pol.status} level={level} />
                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{pol.detail}</p>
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
                className="w-full p-4 text-left hover:bg-[var(--bg-hover)] transition-colors space-y-1.5 flex flex-col cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono-tech text-[12px] text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">{log.id}</strong> · {log.type}
                  </span>
                  <StatusIndicator
                    label={log.severity}
                    level={log.severity === 'P0' ? 'critical' : 'warning'}
                  />
                </div>
                <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed">{log.summary}</p>
                <div className="text-[12.5px] text-[var(--text-muted)] flex items-center justify-between gap-2">
                  <span>
                    Work: <span className="font-mono-tech text-[12px]">{log.workId}</span> · {formatVietnamTime(log.timestamp)}
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </div>
              </button>
            ))}
            <div className="px-4 py-3 bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-[12.5px] text-[var(--text-secondary)]">
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--data-emerald)] shrink-0" />
                <span>{bi('Không lộ bí mật hoặc fencing token trên giao diện.', 'Zero raw secrets or fencing tokens exposed in UI.')}</span>
              </span>
              <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            </div>
          </div>
        )}
      </EvidenceLedgerCard>

      {/* LAYER 5 · ONE NEXT ACTION */}
      <OneNextActionStrip
        directive={bi(
          'Chạy kiểm thử tranh chấp 2 tác nhân & từ chối stale token trong sandbox cô lập (OW09)',
          'Execute isolated 2-actor lock contention & stale-token rejection test (OW09)'
        )}
        detail={bi(
          'Đồng thời kiểm tra facade drift của B03 (Lifecycle Firewall) để xác nhận 6 chính sách khớp mã nguồn.',
          'Also audit B03 Lifecycle Firewall facade drift to ensure all 6 policies match runtime code.'
        )}
        primaryAction={{
          label: bi('Xem Hợp đồng OW09 (M10)', 'Open OW09 contract (M10)'),
          onClick: () => navigate('M10_KNOWLEDGE', { type: 'WORKFLOW', id: 'OW09' }, true),
        }}
        secondaryAction={{
          label: bi('Soi khối B03 (DRIFT)', 'Inspect B03 (DRIFT)'),
          onClick: () => selectEntity({ type: 'BLOCK', id: 'B03' }, true),
        }}
      />
    </div>
  );
};
