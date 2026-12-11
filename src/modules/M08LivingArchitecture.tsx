import React, { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Eye, Layers, ShieldCheck } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { SystemThreeBandPage } from '../components/system/SystemThreeBandPage';
import { ArchBootstrapPanel } from '../components/system/ArchBootstrapPanel';

type ArchTab = 'MODULES' | 'CONTRACTS' | 'INVENTORY' | 'BOOTSTRAP';
type CoreGroup = 'CORE' | 'SUPERVISOR' | 'FUNCTIONAL' | 'INDEPENDENT';

interface Gen2ModuleSpec {
  id: string;
  group: CoreGroup;
  path: string;
  responsibility: string;
}

const GEN2_MODULES: Record<string, Gen2ModuleSpec> = {
  B01: {
    id: 'B01',
    group: 'CORE',
    path: 'core/b01_bootstrap_soul',
    responsibility: 'Bootstrap khởi chạy, Soul & Định danh phiên',
  },
  B03: {
    id: 'B03',
    group: 'CORE',
    path: 'core/b03_lifecycle_firewall',
    responsibility: 'Lifecycle Firewall, Khóa FCFS & Tấm khiên Quota',
  },
  B04: {
    id: 'B04',
    group: 'CORE',
    path: 'core/b04_core_loop_cache',
    responsibility: 'Core Loop Cache & Compiled Living Memory',
  },
  B06: {
    id: 'B06',
    group: 'SUPERVISOR',
    path: 'core/b06_delegation_worktree',
    responsibility: 'Single-Owner A2A Protocol, Điều phối & Worktree',
  },
  B10: {
    id: 'B10',
    group: 'SUPERVISOR',
    path: 'core/b10_e2e_supervisor',
    responsibility: 'Giám sát E2E 7 trạm & Cổng nghiệm thu GP-07',
  },
  B02: {
    id: 'B02',
    group: 'FUNCTIONAL',
    path: 'core/b02_passive_gateway',
    responsibility: 'Passive Gateway & Đọc trạng thái không xâm lấn',
  },
  B05: {
    id: 'B05',
    group: 'FUNCTIONAL',
    path: 'core/b05_cf41_lazy_codemode',
    responsibility: 'CF41 Lazy CodeMode & Policy-as-Code',
  },
  B08: {
    id: 'B08',
    group: 'FUNCTIONAL',
    path: 'core/b08_immune_evolution',
    responsibility: 'Hệ miễn dịch, Bài học GDPL & Tự tiến hóa',
  },
  B09: {
    id: 'B09',
    group: 'FUNCTIONAL',
    path: 'core/b09_asset_territory_hygiene',
    responsibility: 'Quy hoạch lãnh thổ tài sản & Vệ sinh 7 ngày cách ly',
  },
  B07: {
    id: 'B07',
    group: 'INDEPENDENT',
    path: 'core/b07_db_backplane',
    responsibility: 'AIOS.db Single Vault, 10 Circuit Breakers & Hybrid C',
  },
};

const GROUP_COLOR: Record<CoreGroup, string> = {
  CORE: '#2d6a4f',
  SUPERVISOR: '#7c3aed',
  FUNCTIONAL: '#457b9d',
  INDEPENDENT: '#d97706',
};

const GROUP_LABEL: Record<CoreGroup, string> = {
  CORE: '3 CORE',
  SUPERVISOR: '2 SUPERVISOR',
  FUNCTIONAL: '4 FUNCTIONAL',
  INDEPENDENT: '+1 INDEPENDENT',
};

const GEN2_CONTRACT_BASELINES = [
  { code: 'CB-01', scope: 'governance/', rule: 'Luật, Hợp đồng & Danh mục cấu hình (Cấm .py)' },
  { code: 'CB-02', scope: 'docs/', rule: 'Xuất bản 1 chiều từ governance/ (Sổ tay & Kiến trúc)' },
  { code: 'CB-03', scope: 'core/', rule: '10 Core Modules (3-2-4+1) & 36 cơ chế MCH; cấm sqlite3 ngoài B07' },
  { code: 'CB-04', scope: 'runtime/', rule: 'Automation, Lifecycle Hooks & Bridge :8001 (A2A Adapter)' },
  { code: 'CB-05', scope: 'capabilities/', rule: 'Tool, Skill, MCP & 0-AI Runner' },
  { code: 'CB-06', scope: 'b04_memory/compiled/', rule: 'Compiled Living Memory (Đóng băng memory/ ở thư mục gốc)' },
  { code: 'CB-07', scope: 'tests/', rule: 'Temp DB cô lập, Anti-Mock & chuẩn GP-04' },
  { code: 'CB-08', scope: 'products/', rule: 'Sản phẩm độc lập gọi lõi qua runtime/Bridge' },
  { code: 'CB-09', scope: '.agents/ + ai_homes/', rule: 'Đồng bộ luật & cấu hình cho 8 nền tảng AI' },
  { code: 'CB-10', scope: '%LOCALAPPDATA%/RON_AIOS_VAULT', rule: 'Single Vault duy nhất: current_truth/AIOS.db, archive, quarantine' },
  { code: 'CB-11', scope: 'sandbox/ + worktrees/ + runtime/tmp/', rule: 'Vùng thử nghiệm, flow tạm và nhánh worktree cô lập' },
  { code: 'POL-TOPOLOGY-01', scope: '7+1 & Single Vault', rule: 'Chủ quyền RON_HUMAN_SOVEREIGN · Single-Owner A2A tại B06' },
];

const GEN2_INVENTORY = [
  { area: 'Core Modules (3-2-4+1)', metric: '10 modules (105 .py)', status: 'LIVE_VERIFIED' },
  { area: 'Runtime & Bridge :8001', metric: '560 .py', status: 'LIVE_VERIFIED' },
  { area: 'Capabilities & Skills', metric: '79 skills (960 .py)', status: 'LIVE_VERIFIED' },
  { area: 'Registered Services', metric: '11 services', status: 'LIVE_VERIFIED' },
  { area: 'Products', metric: '6 projects', status: 'LIVE_VERIFIED' },
  { area: 'Tests (GP-04)', metric: '96 test_*.py', status: 'LIVE_VERIFIED' },
  { area: 'Agent Rules & Docs', metric: '9 .md rules · 14 docs', status: 'LIVE_VERIFIED' },
];

const GEN2_SSOT_FILES = [
  'governance/SYSTEM_LAW.yaml',
  'governance/CONTRACT_BASELINE.yaml',
  'governance/CORE_BLOCKS_REGISTRY.yaml',
  'governance/ROOT_TREE_CONTRACT.yaml',
];

export const M08LivingArchitecture: React.FC = () => {
  const { snapshot, selectEntity } = useControlCenter();
  const [activeTab, setActiveTab] = useState<ArchTab>('MODULES');
  const blocks = snapshot.blocks;

  const matchCount = blocks.filter((b) => b.comparison === 'MATCH_PREFIX').length;
  const issueBlocks = useMemo(
    () => blocks.filter((b) => b.comparison === 'DRIFT' || !b.boxContractPresent || !b.astParse),
    [blocks]
  );

  const chartData = useMemo(
    () =>
      blocks.map((b) => {
        const spec = GEN2_MODULES[b.id];
        const group: CoreGroup = spec?.group ?? 'FUNCTIONAL';
        const hasIssue = b.comparison === 'DRIFT' || !b.boxContractPresent || !b.astParse;
        return {
          name: b.id,
          files: b.pythonFiles,
          group: GROUP_LABEL[group],
          color: hasIssue ? '#e76f51' : GROUP_COLOR[group],
        };
      }),
    [blocks]
  );

  return (
    <SystemThreeBandPage
      testId="module-m08-architecture"
      code="SYS-06"
      topModel="System"
      title="Master Architecture"
      subtitle="Kiến trúc Gen-2 (7+1 & Single Vault · POL-TOPOLOGY-01), 10 Core Modules (3-2-4+1), 12 Contract Baselines và Single-Owner A2A tại B06."
      kpis={[
        {
          label: 'Topology Gen-2',
          value: '7+1 Vault',
          tone: 'nominal',
          hint: 'POL-TOPOLOGY-01 · 12 CB',
        },
        {
          label: '10 Core Modules',
          value: `${matchCount}/${blocks.length}`,
          tone: matchCount === blocks.length ? 'nominal' : 'warning',
          hint: '3 CORE · 2 SUP · 4 FUNC · +1 B07',
        },
        {
          label: 'Lệch / Thiếu Hợp đồng',
          value: issueBlocks.length,
          tone: issueBlocks.length > 0 ? 'critical' : 'nominal',
          hint: issueBlocks.length === 0 ? 'Khớp 100% hợp đồng' : 'Cần kiểm tra drift',
        },
        {
          label: 'Single-Owner A2A',
          value: 'B06',
          tone: 'nominal',
          hint: 'Adapter: runtime/bridge/:8001',
        },
      ]}
      radarChart={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[12px] font-semibold text-[var(--text-secondary)]">
              Phân bổ 10 Core Modules theo cấu trúc Gen-2 (3-2-4+1)
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#2d6a4f]" />3 Core
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#7c3aed]" />2 Supervisor
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#457b9d]" />4 Functional
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#d97706]" />+1 Independent (B07)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#e76f51]" />Drift
              </span>
            </div>
          </div>

          <div className="h-[165px] w-full">
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={chartData} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(255, 255, 255, 0.025)', radius: 6 }}
                  contentStyle={{
                    backgroundColor: 'rgba(12, 14, 18, 0.68)',
                    backdropFilter: 'blur(6px)',
                    border: '1px solid rgba(255, 255, 255, 0.10)',
                    borderRadius: 6,
                    padding: '5px 9px',
                    fontSize: 11.5,
                    color: '#f1f5f9',
                    boxShadow: 'none',
                  }}
                  labelStyle={{ color: '#cbd5e1', fontWeight: 600, fontSize: 11, marginBottom: 2 }}
                  itemStyle={{ color: '#f8fafc', padding: 0, fontSize: 11.5 }}
                />
                <Bar dataKey="files" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-hairline)] text-[11.5px]">
            <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-3 py-2 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--accent-kicker)] shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-primary)] truncate">
                  Sovereign Authority
                </div>
                <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                  RON_HUMAN_SOVEREIGN_ONLY
                </div>
              </div>
            </div>
            <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-3 py-2 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#7c3aed] shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-primary)] truncate">
                  Single Vault (CB-10)
                </div>
                <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                  %LOCALAPPDATA%/RON_AIOS_VAULT
                </div>
              </div>
            </div>
            <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-3 py-2 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#d97706] shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-primary)] truncate">
                  Git Head · Snapshot
                </div>
                <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                  {snapshot.meta.gitHead ? snapshot.meta.gitHead.slice(0, 8) : '—'} ·{' '}
                  {snapshot.meta.version}
                </div>
              </div>
            </div>
          </div>
        </div>
      }
      reviewTitle="Khối Kiến trúc có Drift hoặc thiếu Hợp đồng"
      reviewCount={issueBlocks.length}
      reviewEmptyText="10/10 Core Modules khớp hash và tuân thủ trọn bộ 12 Contract Baselines Gen-2."
      reviewContent={
        <div className="space-y-2">
          {issueBlocks.map((b) => (
            <div
              key={b.id}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--data-coral)] shrink-0" />
                  <span className="font-mono-tech text-[11px] font-bold text-[var(--data-coral)]">
                    {b.id}
                  </span>
                  <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {b.name}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
                  {GEN2_MODULES[b.id]?.path ?? b.facade} · {b.comparison}
                </div>
              </div>
              <button
                type="button"
                onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem thẻ</span>
              </button>
            </div>
          ))}
        </div>
      }
      detailTitle="Sổ Kiến trúc Gen-2 Chi tiết"
      detailActions={
        <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-[11.5px]">
          <button
            type="button"
            onClick={() => setActiveTab('MODULES')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'MODULES'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            10 Core Modules
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CONTRACTS')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'CONTRACTS'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            12 Contract Baselines
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('INVENTORY')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'INVENTORY'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Kiểm kê & SSOT
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('BOOTSTRAP')}
            className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
              activeTab === 'BOOTSTRAP'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Góc nhìn AI / Bootstrap
          </button>
        </div>
      }
      detailContent={
        activeTab === 'BOOTSTRAP' ? (
          <ArchBootstrapPanel />
        ) : activeTab === 'MODULES' ? (
          <div className="h-[380px] overflow-auto pr-1">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                  <th className="py-2 pr-3">Module</th>
                  <th className="py-2 pr-3">Nhóm 3-2-4+1</th>
                  <th className="py-2 pr-3">Vai trò & Thư mục</th>
                  <th className="py-2 pr-3">Tệp .py</th>
                  <th className="py-2">Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {blocks.map((b) => {
                  const spec = GEN2_MODULES[b.id];
                  const group: CoreGroup = spec?.group ?? 'FUNCTIONAL';
                  return (
                    <tr
                      key={b.id}
                      onClick={() => selectEntity({ type: 'BLOCK', id: b.id }, true)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                    >
                      <td className="py-2 pr-3 font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                        {b.id}
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className="inline-block px-2 py-0.5 rounded font-mono-tech text-[10.5px] font-semibold text-white"
                          style={{ backgroundColor: GROUP_COLOR[group] }}
                        >
                          {GROUP_LABEL[group]}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="font-medium text-[var(--text-primary)]">
                          {spec?.responsibility ?? b.name}
                        </div>
                        <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                          {spec?.path ?? b.facade}
                        </div>
                      </td>
                      <td className="py-2 pr-3 font-mono-tech text-[11.5px]">{b.pythonFiles}</td>
                      <td className="py-2 font-mono-tech text-[11px]">
                        <span
                          className={
                            b.comparison === 'DRIFT'
                              ? 'text-[var(--data-coral)] font-semibold'
                              : 'text-[var(--accent-kicker)] font-semibold'
                          }
                        >
                          {b.comparison}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : activeTab === 'CONTRACTS' ? (
          <div className="h-[380px] overflow-auto pr-1">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                  <th className="py-2 pr-3">Mã Hợp đồng</th>
                  <th className="py-2 pr-3">Phân vùng / Lãnh thổ</th>
                  <th className="py-2">Quy tắc Ràng buộc Gen-2</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {GEN2_CONTRACT_BASELINES.map((cb) => (
                  <tr key={cb.code} className="hover:bg-[var(--bg-hover)] transition-colors">
                    <td className="py-2 pr-3 font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                      {cb.code}
                    </td>
                    <td className="py-2 pr-3 font-mono-tech text-[11px] text-[var(--text-primary)]">
                      {cb.scope}
                    </td>
                    <td className="py-2 text-[var(--text-secondary)]">{cb.rule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-[380px] overflow-auto pr-1 space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] shadow-[0_1px_0_0_var(--border-hairline)]">
                  <tr className="border-b border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] uppercase">
                    <th className="py-2 pr-3">Phân vùng Hệ thống</th>
                    <th className="py-2 pr-3">Quy mô kiểm kê Gen-2</th>
                    <th className="py-2">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {GEN2_INVENTORY.map((row) => (
                    <tr key={row.area} className="hover:bg-[var(--bg-hover)] transition-colors">
                      <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">
                        {row.area}
                      </td>
                      <td className="py-2 pr-3 font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                        {row.metric}
                      </td>
                      <td className="py-2 font-mono-tech text-[11px] text-[var(--accent-kicker)] font-semibold">
                        {row.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-2 border-t border-[var(--border-hairline)]">
              <div className="text-[11.5px] font-semibold text-[var(--text-secondary)] mb-2">
                4 Tệp Nguồn Chân lý Duy nhất (SSOT)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GEN2_SSOT_FILES.map((file) => (
                  <div
                    key={file}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono-tech text-[11px] text-[var(--text-primary)]"
                  >
                    {file}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      }
    />
  );
};
