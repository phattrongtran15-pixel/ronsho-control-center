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

  const hubCount = snapshot.assets.filter((a) => a.category === 'HUB_5174').length;
  const schemaCount = snapshot.assets.filter((a) => a.category === 'SCHEMA').length;
  const govCount = snapshot.assets.filter((a) => a.category === 'GOVERNANCE').length;
  const srcCount = snapshot.assets.filter((a) => a.category === 'CONTROL_SOURCE').length;

  const largestAssets = [...snapshot.assets]
    .filter((a) => a.bytes !== null)
    .sort((a, b) => (b.bytes ?? 0) - (a.bytes ?? 0))
    .slice(0, 5);
  const maxBytes = Math.max(1, ...largestAssets.map((a) => a.bytes ?? 0));

  return (
    <div className="space-y-6">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        code="RPT-09"
        category={bi('THƯ VIỆN TÀI SẢN · HUB 5174 & 350 SKILL CARDS', 'ASSET & EVIDENCE VAULT · HUB 5174 & 350 SKILLS')}
        title={t('mod.M09_ASSETS.title')}
        scope={bi(
          'Quản trị 8 tài sản gốc Hub :5174, 350 Skill Cards vật lý (vs 351 Master — GAP04) và schema chuẩn. Phân tách tuyệt đối 3 loại mã băm SHA-256.',
          'Manages 8 Hub :5174 root assets, 350 physical Skill Cards (vs 351 Master — GAP04), and canonical schemas with strict 3-type SHA-256 separation.'
        )}
        summaryText={`RON-SHO RPT-09 Asset Library · Hub Assets: ${hubCount} (8/8 prefix match, Full Seal UNKNOWN) · Skill Cards: ${snapshot.counts.skillCardsPhysical}/${snapshot.counts.skillCardsMasterReported} Master (GAP04 P1)`}
        extraActions={
          <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => setViewMode('GRID')}
              className={`h-10 px-3 inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-semibold uppercase ${
                viewMode === 'GRID'
                  ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('TABLE')}
              className={`h-10 px-3 inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-semibold uppercase ${
                viewMode === 'TABLE'
                  ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Table</span>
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
          'Phân biệt nghiêm 3 loại mã băm: (1) HTTP Response Hash của trang Hub :5174, (2) Physical File Hash 64 ký tự trên đĩa, và (3) Full Reference Seal. Chênh lệch 1 Skill Card (GAP04) không suy đoán tên.',
          'Strictly distinguishes (1) Hub :5174 HTTP Response Hash, (2) Physical 64-char File Hash on disk, and (3) Full Reference Seal. Missing 1 Skill Card (GAP04) is never guessed.'
        )}
        metaItems={[
          {
            label: 'HUB :5174 HTTP SHA',
            value: 'ae412d6ec25e...',
            copyable: 'ae412d6ec25e4c3a55dc6e774d4d1faa784d53f4ac4f0eca300b0a79961ba470',
          },
          { label: 'PREFIX MATCH', value: '8/8 (15-CHAR)' },
          { label: 'FULL SEAL', value: 'UNKNOWN' },
        ]}
        primaryTile={{
          kicker: bi('SKILL CARDS VẬT LÝ', 'PHYSICAL SKILL CARDS'),
          value: snapshot.counts.skillCardsPhysical,
          subtext: bi(`vs ${snapshot.counts.skillCardsMasterReported} Master (GAP04 P1 · JSON+SKILL.md)`, `vs ${snapshot.counts.skillCardsMasterReported} Master (GAP04 P1 · JSON+SKILL.md)`),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP04' }, true),
        }}
        secondaryTile={{
          kicker: bi('TÀI SẢN HUB :5174', 'HUB :5174 ASSETS'),
          value: hubCount,
          subtext: bi('8/8 khớp tiền tố 15 ký tự', '8/8 15-char prefix match'),
        }}
        tertiaryTile={{
          kicker: bi('NIÊM PHONG ĐẦY ĐỦ 64-CHAR', 'FULL 64-CHAR SEAL'),
          value: 'UNKNOWN',
          subtext: bi('Khớp tiền tố ≠ đối chiếu đủ 64 ký tự', 'Prefix match ≠ 64-char verification'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('PHÂN LOẠI TÀI SẢN TRONG KHO CHỨNG CỨ', 'EVIDENCE VAULT BY ASSET CATEGORY')}
          subtitle={bi('Gồm tài sản gốc Hub 5174, Schema chuẩn, tài liệu Quản trị và Mã nguồn Control.', 'Spans Hub 5174 originals, canonical Schemas, Governance docs, and Control Source.')}
          centerValue={snapshot.assets.length}
          centerLabel="ASSETS"
          slices={[
            { label: 'HUB_5174', value: hubCount, color: 'var(--accent-primary)' },
            { label: 'SCHEMA', value: schemaCount, color: 'var(--data-cyan)' },
            { label: 'GOVERNANCE', value: govCount, color: 'var(--data-emerald)' },
            { label: 'CONTROL_SOURCE', value: srcCount, color: 'var(--data-volt)' },
          ]}
        />

        <EditorialHorizontalBarsCard
          title={bi('DUNG LƯỢNG TOP 5 TÀI SẢN LỚN NHẤT (KB)', 'TOP 5 LARGEST ARTIFACTS BY SIZE (KB)')}
          subtitle={bi('Đo trực tiếp kích thước vật lý trên đĩa — nhấn để mở Inspector đối chiếu SHA-256.', 'Physical on-disk byte measurement — click to inspect full SHA-256 metadata.')}
          items={largestAssets.map((a) => ({
            id: a.id,
            label: `${a.id} · ${a.name}`,
            value: Math.round((a.bytes ?? 0) / 1024),
            maxValue: Math.max(1, Math.round(maxBytes / 1024)),
            unit: ' KB',
            color: 'var(--data-cyan)',
            onClick: () => selectEntity({ type: 'ASSET', id: a.id }, true),
          }))}
        />
      </section>

      {/* 3-Hash Semantics Distinction Strip */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 sm:p-5 space-y-3">
        <div className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.11em] text-[var(--accent-kicker)] flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" /> {bi('PHÂN BIỆT 3 LOẠI MÃ BĂM SHA-256 (KHÔNG NHẦM LẪN)', '3-HASH SEMANTIC DISTINCTION (ZERO CONFLATION)')}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[13px]">
          <div className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
            <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">1. HTTP RESPONSE HASH</div>
            <div className="font-bold text-[var(--text-primary)]">{bi('Trang chỉ mục Hub :5174', 'Hub :5174 Index Page')}</div>
            <HashChip hash="ae412d6ec25e4c3a55dc6e774d4d1faa784d53f4ac4f0eca300b0a79961ba470" length={14} />
          </div>
          <div className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
            <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">2. PHYSICAL FILE HASH</div>
            <div className="font-bold text-[var(--text-primary)]">{bi('64 ký tự đo trực tiếp trên đĩa', '64-char On-Disk Digest')}</div>
            <div className="text-[12px] text-[var(--data-emerald)]">{bi('8/8 khớp tiền tố 15 ký tự Hub', '8/8 match 15-char Hub prefix')}</div>
          </div>
          <div className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
            <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">3. FULL REFERENCE SEAL</div>
            <div className="font-bold text-[var(--accent-kicker)]">UNKNOWN</div>
            <div className="text-[12px] text-[var(--text-secondary)]">{bi('Khớp tiền tố ≠ so đủ 64 ký tự', 'Prefix match ≠ 64-char full seal')}</div>
          </div>
        </div>
      </section>

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={bi('DANH MỤC TÀI SẢN & BẰNG CHỨNG (ASSET VAULT)', 'ASSET & EVIDENCE VAULT LEDGER')}
        subtitle={bi('Chọn bất kỳ tài sản nào để mở Inspector xem trọn mã băm, đường dẫn và phụ thuộc.', 'Select any artifact to open Inspector with full SHA-256, path, and dependency lineage.')}
        filters={[
          { id: 'ALL', label: `${t('report.all')} (${snapshot.assets.length})` },
          { id: 'HUB_5174', label: `Hub 5174 (${hubCount})` },
          { id: 'SCHEMA', label: 'Schemas' },
          { id: 'GOVERNANCE', label: 'Governance' },
          { id: 'CONTROL_SOURCE', label: 'Source' },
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
                      <span className="font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)] flex items-center gap-1.5">
                        {a.category === 'HUB_5174' ? <FolderArchive className="w-3.5 h-3.5" /> : <FileCode2 className="w-3.5 h-3.5" />}
                        {a.id}
                      </span>
                      <StatusIndicator
                        label={a.matchPrefix ? 'PREFIX MATCH' : a.verification}
                        level={a.matchPrefix ? 'nominal' : 'unknown'}
                      />
                    </div>
                    <h3 className="text-[14.5px] font-bold text-[var(--text-primary)] leading-snug">{a.name}</h3>
                    <div className="font-mono-tech text-[11px] text-[var(--text-muted)] break-all">{a.path}</div>
                    <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{a.previewExcerpt}</p>
                  </div>
                  <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-1 font-mono-tech text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <HashChip hash={a.fileSha256} kind="SHA" length={12} />
                      <span className="text-[var(--text-secondary)] tabular-nums">{formatBytes(a.bytes)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--text-muted)]">
                      <span>Seal: {a.fullReferenceHashMatch}</span>
                      <span>Acc: {a.acceptance}</span>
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
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[11px] uppercase text-[var(--text-muted)]">
                    <th className="py-3 px-4">Asset ID</th>
                    <th className="py-3 px-4">Path & Name</th>
                    <th className="py-3 px-3 text-right">Size</th>
                    <th className="py-3 px-3">File SHA-256</th>
                    <th className="py-3 px-3">Hub Prefix</th>
                    <th className="py-3 px-4">Full Seal</th>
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
                        <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">{a.path}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tech tabular-nums whitespace-nowrap">{formatBytes(a.bytes)}</td>
                      <td className="py-2.5 px-3"><HashChip hash={a.fileSha256} length={14} /></td>
                      <td className="py-2.5 px-3 font-mono-tech text-[11.5px] text-[var(--data-emerald)]">{a.hubPrefix || 'N/A'}</td>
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
                    <span className="font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                      {a.id} · {formatBytes(a.bytes)}
                    </span>
                    <StatusIndicator label={a.fullReferenceHashMatch} level="warning" />
                  </div>
                  <div className="text-[14px] font-bold text-[var(--text-primary)]">{a.name}</div>
                  <div className="flex items-center justify-between font-mono-tech text-[11px] text-[var(--text-muted)]">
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
              <div className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--text-primary)]">
                {bi('ĐỐI CHIẾU METADATA & NIÊM PHONG (SIDE-BY-SIDE)', 'SIDE-BY-SIDE SEAL COMPARISON')}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  aria-label="Asset A"
                  value={compareA.id}
                  onChange={(e) => setCompareIds([e.target.value, compareB.id])}
                  className="h-9 px-2.5 text-[12px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                >
                  {snapshot.assets.map((a) => (
                    <option key={`ca-${a.id}`} value={a.id}>{a.id} · {a.name}</option>
                  ))}
                </select>
                <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">vs</span>
                <select
                  aria-label="Asset B"
                  value={compareB.id}
                  onChange={(e) => setCompareIds([compareA.id, e.target.value])}
                  className="h-9 px-2.5 text-[12px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                >
                  {snapshot.assets.map((a) => (
                    <option key={`cb-${a.id}`} value={a.id}>{a.id} · {a.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono-tech text-[11.5px]">
              {[compareA, compareB].map((item) => (
                <div key={`cmp-${item.id}`} className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5">
                  <div className="font-sans text-[13.5px] font-bold text-[var(--text-primary)]">{item.id} · {item.name}</div>
                  <div className="text-[var(--text-muted)] break-all">{item.path}</div>
                  <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-[var(--border-hairline)]">
                    <div>Size: <span className="text-[var(--text-primary)]">{formatBytes(item.bytes)}</span></div>
                    <div>Ver: <span className="text-[var(--text-primary)]">{item.version}</span></div>
                    <div>Mat: <span className="text-[var(--text-primary)]">{item.maturity}</span></div>
                    <div>Seal: <span className="text-[var(--accent-kicker)]">{item.fullReferenceHashMatch}</span></div>
                  </div>
                  <div className="pt-1 break-all text-[var(--text-secondary)]">SHA-256: {item.fileSha256}</div>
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
          label: bi('Inspect GAP04 (P1)', 'Inspect GAP04 (P1)'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP04' }, true),
        }}
        secondaryAction={{
          label: bi('Xem Kiến trúc C4 (M08)', 'View C4 Architecture (M08)'),
          onClick: () => navigate('M08_ARCHITECTURE'),
        }}
      />
    </div>
  );
};
