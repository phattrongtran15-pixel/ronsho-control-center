import React, { useMemo, useState } from 'react';
import { ChevronRight, FileCode2, FolderArchive, Grid3X3, ShieldCheck, Table2 } from 'lucide-react';
import { formatBytes } from '../data/adapter';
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
import { HashChip, StatusIndicator } from '../components/ui/Primitives';
import type { HubAsset } from '../types/controlCenter';

export const M09AssetLibrary: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [viewMode, setViewMode] = useState<'GRID' | 'TABLE'>('GRID');
  const [category, setCategory] = useState<'ALL' | HubAsset['category']>('ALL');
  const [search, setSearch] = useState('');
  const [compareIds, setCompareIds] = useState<[string, string]>(['HUB-02', 'HUB-05']);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.assets.filter((a) => {
      if (category !== 'ALL' && a.category !== category) return false;
      if (q && !`${a.id} ${a.name} ${a.path} ${a.fileSha256} ${a.owner} ${a.workId}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [snapshot.assets, category, search]);

  const compareA = snapshot.assets.find((a) => a.id === compareIds[0]) || snapshot.assets[0];
  const compareB = snapshot.assets.find((a) => a.id === compareIds[1]) || snapshot.assets[1];

  const isDemo = snapshot.meta.dataMode === 'DEMO';
  const hubCount = snapshot.assets.filter((a) => a.category === 'HUB_5174').length;
  const schemaCount = snapshot.assets.filter((a) => a.category === 'SCHEMA').length;
  const govCount = snapshot.assets.filter((a) => a.category === 'GOVERNANCE').length;
  const srcCount = snapshot.assets.filter((a) => a.category === 'CONTROL_SOURCE').length;
  const skillCards24h = useMemo(
    () => buildModuleSparkline24h('skill_cards_inventory', snapshot.counts.skillCardsPhysical, snapshot.meta.captureAt),
    [snapshot.counts.skillCardsPhysical, snapshot.meta.captureAt]
  );

  const largestAssets = [...snapshot.assets]
    .filter((a): a is HubAsset & { bytes: number } => typeof a.bytes === 'number' && Number.isFinite(a.bytes))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 5);
  const maxBytes = Math.max(1, ...largestAssets.map((a) => a.bytes));

  return (
    <div className="space-y-5">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        title={t('mod.M09_ASSETS.title')}
        scope={bi(
          'Quản trị 8 tài sản gốc Hub :5174, 350 Skill Cards vật lý và phân tách tuyệt đối 3 loại mã băm SHA-256.',
          'Manages 8 Hub :5174 assets, 350 physical Skill Cards, and strict 3-type SHA-256 separation.'
        )}
        summaryText={`RON-SHO Asset Library · Hub Assets: ${hubCount} (8/8 prefix match, Full Seal UNKNOWN) · Skill Cards: ${snapshot.counts.skillCardsPhysical}/${snapshot.counts.skillCardsMasterReported} Master (GAP04 P1)`}
        primaryCta={{
          label: bi('Soi chênh lệch GAP04', 'Inspect GAP04 Delta'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP04' }, true),
        }}
        extraActions={
          <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => setViewMode('GRID')}
              className={`h-9 px-3 inline-flex items-center gap-1.5 text-[13px] font-medium cursor-pointer ${
                viewMode === 'GRID'
                  ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>{bi('Lưới', 'Grid')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('TABLE')}
              className={`h-9 px-3 inline-flex items-center gap-1.5 text-[13px] font-medium cursor-pointer ${
                viewMode === 'TABLE'
                  ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>{bi('Bảng', 'Table')}</span>
            </button>
          </div>
        }
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="350"
        verdictTitle={bi(
          '8/8 tài sản Hub :5174 khớp tiền tố SHA-256 15 ký tự, nhưng niêm phong 64 ký tự đầy đủ là UNKNOWN; 350/351 Skill Cards hợp lệ.',
          '8/8 Hub :5174 assets match 15-char SHA-256 prefixes while 64-char Full Reference Seals remain UNKNOWN; 350/351 Skill Cards verified.'
        )}
        verdictBody={bi(
          'Phân biệt nghiêm 3 loại mã băm: (1) HTTP Response Hash của trang Hub :5174, (2) Physical File Hash 64 ký tự trên đĩa và (3) Full Reference Seal. Chênh lệch 1 Skill Card (GAP04) không suy đoán tên.',
          'Strictly distinguishes (1) Hub :5174 HTTP Response Hash, (2) Physical 64-char File Hash on disk, and (3) Full Reference Seal. Missing 1 Skill Card (GAP04) is never guessed.'
        )}
        metaItems={[
          {
            label: 'Hub :5174 HTTP SHA',
            value: 'ae412d6ec25e...',
            copyable: 'ae412d6ec25e4c3a55dc6e774d4d1faa784d53f4ac4f0eca300b0a79961ba470',
            mono: true,
          },
          { label: bi('Khớp tiền tố', 'Prefix match'), value: bi('8/8 (15 ký tự)', '8/8 (15-char)') },
          { label: bi('Niêm phong đầy đủ', 'Full seal'), value: 'UNKNOWN', mono: true },
        ]}
        primaryTile={{
          kicker: bi('Skill Cards vật lý', 'Physical Skill Cards'),
          value: snapshot.counts.skillCardsPhysical,
          tone: 'neutral',
          chart: (
            <MiniSparkline
              data={skillCards24h}
              label="Cards"
              isFixture={isDemo}
              metricLabel="Skill Cards"
              valueUnit="Cards"
              tone="neutral"
              ariaLabel={bi(
                `Xu hướng 24 giờ kiểm kê Skill Cards vật lý, hiện đạt ${snapshot.counts.skillCardsPhysical} thẻ`,
                `Last 24 hours physical Skill Cards index trend, currently ${snapshot.counts.skillCardsPhysical}`
              )}
            />
          ),
          subtext: bi(
            `So với ${snapshot.counts.skillCardsMasterReported} Master (GAP04 P1 · JSON+SKILL.md)`,
            `vs ${snapshot.counts.skillCardsMasterReported} Master (GAP04 P1 · JSON+SKILL.md)`
          ),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP04' }, true),
        }}
        secondaryTile={{
          kicker: bi('Tài sản Hub :5174', 'Hub :5174 assets'),
          value: hubCount,
          tone: 'neutral',
          subtext: bi('8/8 khớp tiền tố 15 ký tự', '8/8 15-char prefix match'),
        }}
        tertiaryTile={{
          kicker: bi('Niêm phong 64 ký tự', 'Full 64-char seal'),
          value: 'UNKNOWN',
          tone: 'neutral',
          subtext: bi('Khớp tiền tố ≠ đối chiếu đủ 64 ký tự', 'Prefix match ≠ 64-char verification'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('Phân loại tài sản trong kho chứng cứ', 'Evidence vault by asset category')}
          subtitle={bi('Gồm tài sản gốc Hub 5174, Schema chuẩn, tài liệu Quản trị và Mã nguồn Control.', 'Spans Hub 5174 originals, canonical Schemas, Governance docs, and Control Source.')}
          centerValue={snapshot.assets.length}
          centerLabel={bi('Tài sản', 'Assets')}
          slices={[
            { label: 'Hub 5174', value: hubCount, color: 'var(--accent-primary)' },
            { label: 'Schema', value: schemaCount, color: 'var(--data-cyan)' },
            { label: bi('Quản trị', 'Governance'), value: govCount, color: 'var(--data-emerald)' },
            { label: bi('Mã nguồn', 'Control source'), value: srcCount, color: 'var(--data-volt)' },
          ]}
        />

        <EditorialHorizontalBarsCard
          title={bi('Dung lượng top 5 tài sản lớn nhất (KB)', 'Top 5 largest artifacts by size (KB)')}
          subtitle={bi('Đo trực tiếp kích thước vật lý trên đĩa, nhấn để mở Thanh soi đối chiếu SHA-256.', 'Physical on-disk byte measurement; click to inspect full SHA-256 metadata.')}
          items={largestAssets.map((a) => ({
            id: a.id,
            label: `${a.id} · ${a.name}`,
            value: Math.round(a.bytes / 1024),
            maxValue: Math.max(1, Math.round(maxBytes / 1024)),
            unit: ' KB',
            color: 'var(--data-cyan)',
            onClick: () => selectEntity({ type: 'ASSET', id: a.id }, true),
          }))}
        />
      </section>

      {/* 3-Hash Semantics Distinction Strip */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 sm:p-5 space-y-3">
        <div className="text-[13.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>{bi('Phân biệt 3 loại mã băm SHA-256 (Không nhầm lẫn)', '3-hash semantic distinction (Zero conflation)')}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[13px]">
          <div className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
            <div className="text-[12.5px] font-semibold text-[var(--text-muted)]">1. HTTP Response Hash</div>
            <div className="font-bold text-[var(--text-primary)]">{bi('Trang chỉ mục Hub :5174', 'Hub :5174 index page')}</div>
            <HashChip hash="ae412d6ec25e4c3a55dc6e774d4d1faa784d53f4ac4f0eca300b0a79961ba470" length={14} />
          </div>
          <div className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
            <div className="text-[12.5px] font-semibold text-[var(--text-muted)]">2. Physical File Hash</div>
            <div className="font-bold text-[var(--text-primary)]">{bi('64 ký tự đo trực tiếp trên đĩa', '64-char on-disk digest')}</div>
            <div className="text-[12.5px] text-[var(--data-emerald)]">{bi('8/8 khớp tiền tố 15 ký tự Hub', '8/8 match 15-char Hub prefix')}</div>
          </div>
          <div className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
            <div className="text-[12.5px] font-semibold text-[var(--text-muted)]">3. Full Reference Seal</div>
            <div className="font-mono-tech font-bold text-[var(--accent-kicker)]">UNKNOWN</div>
            <div className="text-[12.5px] text-[var(--text-secondary)]">{bi('Khớp tiền tố ≠ so đủ 64 ký tự', 'Prefix match ≠ 64-char full seal')}</div>
          </div>
        </div>
      </section>

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={bi('Danh mục tài sản & bằng chứng (Asset Vault)', 'Asset & evidence vault ledger')}
        subtitle={bi('Chọn bất kỳ tài sản nào để mở Thanh soi xem trọn mã băm, đường dẫn và phụ thuộc.', 'Select any artifact to open Inspector with full SHA-256, path, and dependency lineage.')}
        filters={[
          { id: 'ALL', label: `${t('report.all')} (${snapshot.assets.length})` },
          { id: 'HUB_5174', label: `Hub 5174 (${hubCount})` },
          { id: 'SCHEMA', label: 'Schemas' },
          { id: 'GOVERNANCE', label: bi('Quản trị', 'Governance') },
          { id: 'CONTROL_SOURCE', label: bi('Mã nguồn', 'Source') },
        ]}
        activeFilter={category}
        onFilterChange={(id) => setCategory(id as 'ALL' | HubAsset['category'])}
        searchValue={search}
        onSearchChange={setSearch}
      >
        {viewMode === 'GRID' ? (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredAssets.map((a) => {
              const isSelected = selection?.type === 'ASSET' && selection.id === a.id;
              return (
                <SpotlightCard
                  key={a.id}
                  onClick={() => selectEntity({ type: 'ASSET', id: a.id }, true)}
                  className={`p-4 flex flex-col justify-between gap-3 ${isSelected ? 'border-[var(--accent-primary)]' : ''}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)] flex items-center gap-1.5">
                        {a.category === 'HUB_5174' ? <FolderArchive className="w-3.5 h-3.5" /> : <FileCode2 className="w-3.5 h-3.5" />}
                        {a.id}
                      </span>
                      <StatusIndicator
                        label={a.matchPrefix ? 'PREFIX MATCH' : a.verification}
                        level={a.matchPrefix ? 'nominal' : 'unknown'}
                      />
                    </div>
                    <h3 className="text-[14.5px] font-bold text-[var(--text-primary)] leading-snug">{a.name}</h3>
                    <div className="font-mono-tech text-[12px] text-[var(--text-muted)] break-all">{a.path}</div>
                    <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{a.previewExcerpt}</p>
                  </div>
                  <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-1 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <HashChip hash={a.fileSha256} kind="SHA" length={12} />
                      <span className="text-[var(--text-secondary)] tabular-nums">{formatBytes(a.bytes)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--text-muted)]">
                      <span>{bi('Niêm phong:', 'Seal:')} {a.fullReferenceHashMatch}</span>
                      <span>{bi('Nghiệm thu:', 'Acc:')} {a.acceptance}</span>
                    </div>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px] min-w-[860px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12.5px] font-semibold text-[var(--text-muted)]">
                    <th className="py-3 px-4">{bi('Mã tài sản', 'Asset ID')}</th>
                    <th className="py-3 px-4">{bi('Tên & Đường dẫn', 'Path & name')}</th>
                    <th className="py-3 px-3 text-right">{bi('Dung lượng', 'Size')}</th>
                    <th className="py-3 px-3">SHA-256</th>
                    <th className="py-3 px-3">{bi('Tiền tố Hub', 'Hub prefix')}</th>
                    <th className="py-3 px-4">{bi('Niêm phong đầy đủ', 'Full seal')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredAssets.map((a) => (
                    <tr
                      key={`tbl-${a.id}`}
                      onClick={() => selectEntity({ type: 'ASSET', id: a.id }, true)}
                      className="hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono-tech font-bold text-[var(--accent-kicker)] whitespace-nowrap">{a.id}</td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[var(--text-primary)]">{a.name}</div>
                        <div className="font-mono-tech text-[12px] text-[var(--text-muted)]">{a.path}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">{formatBytes(a.bytes)}</td>
                      <td className="py-2.5 px-3"><HashChip hash={a.fileSha256} length={14} /></td>
                      <td className="py-2.5 px-3 font-mono-tech text-[12px] text-[var(--data-emerald)]">{a.hubPrefix || 'N/A'}</td>
                      <td className="py-2.5 px-4"><StatusIndicator label={a.fullReferenceHashMatch} level="warning" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[var(--border-hairline)]">
              {filteredAssets.map((a) => (
                <button
                  key={`m-ast-${a.id}`}
                  type="button"
                  onClick={() => selectEntity({ type: 'ASSET', id: a.id }, true)}
                  className="w-full p-4 text-left space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)]">
                      {a.id} · {formatBytes(a.bytes)}
                    </span>
                    <StatusIndicator label={a.fullReferenceHashMatch} level="warning" />
                  </div>
                  <div className="text-[14px] font-bold text-[var(--text-primary)]">{a.name}</div>
                  <div className="flex items-center justify-between font-mono-tech text-[12px] text-[var(--text-muted)]">
                    <span className="truncate">{a.path}</span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Side-by-Side Comparison */}
        {compareA && compareB && (
          <div className="p-4 sm:p-5 border-t border-[var(--border-hairline)] space-y-3 bg-[var(--bg-canvas)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                {bi('Đối chiếu metadata & niêm phong song song', 'Side-by-side seal comparison')}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  aria-label="Asset A"
                  value={compareA.id}
                  onChange={(e) => setCompareIds([e.target.value, compareB.id])}
                  className="h-9 px-2.5 text-[13px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                >
                  {snapshot.assets.map((a) => (
                    <option key={`ca-${a.id}`} value={a.id}>{a.id} · {a.name}</option>
                  ))}
                </select>
                <span className="text-[12.5px] text-[var(--text-muted)]">vs</span>
                <select
                  aria-label="Asset B"
                  value={compareB.id}
                  onChange={(e) => setCompareIds([compareA.id, e.target.value])}
                  className="h-9 px-2.5 text-[13px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                >
                  {snapshot.assets.map((a) => (
                    <option key={`cb-${a.id}`} value={a.id}>{a.id} · {a.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12.5px]">
              {[compareA, compareB].map((item) => (
                <div key={`cmp-${item.id}`} className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5">
                  <div className="text-[14px] font-bold text-[var(--text-primary)]">{item.id} · {item.name}</div>
                  <div className="font-mono-tech text-[12px] text-[var(--text-muted)] break-all">{item.path}</div>
                  <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-[var(--border-hairline)]">
                    <div>{bi('Dung lượng:', 'Size:')} <span className="text-[var(--text-primary)] tabular-nums">{formatBytes(item.bytes)}</span></div>
                    <div>{bi('Phiên bản:', 'Ver:')} <span className="text-[var(--text-primary)]">{item.version}</span></div>
                    <div>{bi('Độ chín:', 'Maturity:')} <span className="text-[var(--text-primary)]">{item.maturity}</span></div>
                    <div>{bi('Niêm phong:', 'Seal:')} <span className="font-mono-tech text-[var(--accent-kicker)]">{item.fullReferenceHashMatch}</span></div>
                  </div>
                  <div className="pt-1 break-all font-mono-tech text-[12px] text-[var(--text-secondary)]">SHA-256: {item.fileSha256}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </EvidenceLedgerCard>

      {/* LAYER 5 · ONE NEXT ACTION */}
      <OneNextActionStrip
        directive={bi(
          'Xuất bảng SHA-256 64 ký tự đầy đủ trên Hub :5174 và đối chiếu 1 Skill Card chênh lệch (GAP04)',
          'Publish full 64-char SHA-256 reference seals on Hub :5174 and reconcile 1-card delta (GAP04)'
        )}
        detail={bi(
          'Xác nhận 350/351 Skill Cards trong agent/skills khớp danh mục Master mà không suy đoán tên thẻ thiếu.',
          'Audit the 350 vs 351 Skill Card inventory delta without speculating on the missing card name.'
        )}
        primaryAction={{
          label: bi('Soi GAP04 (P1)', 'Inspect GAP04 (P1)'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP04' }, true),
        }}
        secondaryAction={{
          label: bi('Xem Kiến trúc C4 (M08)', 'View C4 architecture (M08)'),
          onClick: () => navigate('M08_ARCHITECTURE'),
        }}
      />
    </div>
  );
};
