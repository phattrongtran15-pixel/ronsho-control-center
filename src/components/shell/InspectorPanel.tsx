import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  ExternalLink,
  FileCode2,
  Image as ImageIcon,
  Layers,
  Link2,
  Pin,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { resolveInspectorDetail } from '../../data/adapter';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useAiosAdapter } from '../../state/AiosAdapterContext';
import { useSteward } from '../../state/StewardContext';
import { useSettings } from '../../state/SettingsContext';
import { useI18n } from '../../i18n/I18nContext';
import { StatusIndicator } from '../ui/Primitives';
import { callWorkBridge, WorkSovereignActionCard } from './WorkSovereignActionCard';
import type { WorkExecutiveBrief, WorkItem } from '../../types/controlCenter';

interface ParsedEvidenceItem {
  raw: string;
  kind: 'LINK' | 'IMAGE' | 'FILE' | 'DB_KEY';
  label: string;
  href?: string;
}

export type DemandOriginKind = 'RON' | 'SYSTEM' | 'AUTO_BIND';

export function classifyDemandOrigin(title: string, domain = '', mission = ''): DemandOriginKind {
  const t = (title || '').trim();
  const combined = `${t} ${domain} ${mission}`.toLowerCase();
  if (/^(mcp\s*auto[-_\s]?bind|auto[-_\s]?bind)/i.test(t) || combined.includes('auto_mcp_work_bound')) {
    return 'AUTO_BIND';
  }
  if (
    /\b(aios\.db|bridge|quarantine|hygiene|health|heartbeat|sync|vault|backup|policy|governance|watchdog|daemon|schema|migration|audit|verifier|gp-07|cleanup|clean-room|context-shield)\b/i.test(
      combined
    )
  ) {
    return 'SYSTEM';
  }
  return 'RON';
}

export const DEMAND_ORIGIN_META: Record<
  DemandOriginKind,
  { label: string; shortLabel: string; color: string; bgClass: string }
> = {
  RON: {
    label: 'Demand của Ron',
    shortLabel: 'Ron',
    color: '#22c55e',
    bgClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400',
  },
  SYSTEM: {
    label: 'Demand Hệ thống',
    shortLabel: 'Hệ thống',
    color: '#3b82f6',
    bgClass: 'border-blue-500/35 bg-blue-500/10 text-blue-400',
  },
  AUTO_BIND: {
    label: 'Auto-Bind MCP',
    shortLabel: 'Auto-Bind',
    color: '#9ca3af',
    bgClass: 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]',
  },
};

function shortIdDisplay(id: string): string {
  if (!id || id.length <= 16) return id;
  if (id.startsWith('WRK-')) return id.slice(0, 12);
  return `${id.slice(0, 14)}…`;
}

function classifyEvidence(rawInput: string): ParsedEvidenceItem {
  const raw = rawInput.trim();
  const isHttp = /^https?:\/\/\S+/i.test(raw);
  const isImage =
    /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(raw) || raw.startsWith('data:image/');

  if (isImage) {
    const cleanName = raw.split(/[\\/]/).pop() || raw;
    return {
      raw,
      kind: 'IMAGE',
      label: cleanName,
      href: isHttp || raw.startsWith('/') || raw.startsWith('data:image/') ? raw : undefined,
    };
  }

  if (isHttp) {
    return {
      raw,
      kind: 'LINK',
      label: raw.replace(/^https?:\/\//i, ''),
      href: raw,
    };
  }

  const isDbKey =
    /^AIOS\.db::/i.test(raw) ||
    /^(SDEC|WRK|VRF|REQ|RCP|LEASE|LCK)-[A-Za-z0-9_-]+$/i.test(raw);

  if (isDbKey) {
    return {
      raw,
      kind: 'DB_KEY',
      label: raw,
    };
  }

  const isFile =
    /[\\/]/.test(raw) ||
    /\.(tsx?|jsx?|py|md|json|yaml|yml|sql|db|html|css|pdf|docx?|xlsx?|csv|txt|log)$/i.test(raw);

  if (isFile) {
    const cleanName = raw.split(/[\\/]/).pop() || raw;
    return {
      raw,
      kind: 'FILE',
      label: cleanName,
    };
  }

  return {
    raw,
    kind: 'DB_KEY',
    label: raw,
  };
}

function extractEvidenceItems(
  evidenceList: string[],
  extraTexts: Array<string | undefined>
): ParsedEvidenceItem[] {
  const seen = new Set<string>();
  const items: ParsedEvidenceItem[] = [];

  const pushUnique = (raw: string) => {
    const clean = raw.trim().replace(/[),.;]+$/, '');
    if (!clean || clean === 'UNKNOWN' || seen.has(clean)) return;
    seen.add(clean);
    items.push(classifyEvidence(clean));
  };

  for (const ev of evidenceList) {
    pushUnique(ev);
  }

  const urlRegex = /https?:\/\/[^\s"'<>]+/gi;
  const pathRegex =
    /(?:[A-Za-z]:\\[^\s"'<>|]+|(?:products|src|docs|governance|capabilities|scripts|core)[\\/][^\s"'<>|]+)/gi;

  for (const txt of extraTexts) {
    if (!txt) continue;
    const urls = txt.match(urlRegex) ?? [];
    for (const u of urls) pushUnique(u);
    const paths = txt.match(pathRegex) ?? [];
    for (const p of paths) pushUnique(p);
  }

  return items;
}

/**
 * Executive Center Peek 2-Column Modal (Wave 6.5)
 * - Never occupies flex layout width (zero chart/table squeezing, zero empty black void).
 * - Renders cleanly above floating FAB & StatusBar (z-[70]).
 * - Supports Prev / Next rapid review cycling across decisions & works.
 */
export const InspectorPanel: React.FC = () => {
  const { bi } = useI18n();
  const {
    snapshot,
    selection,
    inspectorOpen,
    setInspectorOpen,
    navigate,
    selectEntity,
    refreshSnapshot,
  } = useControlCenter();
  const { adapter, config } = useAiosAdapter();
  const { settings } = useSettings();
  const { openWithPrompt, pinContext } = useSteward();

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [techFooterOpen, setTechFooterOpen] = useState(false);

  // Sovereign verdict state inside Center Peek for DECISION items
  const [verdictNote, setVerdictNote] = useState('');
  const [confirmVerdict, setConfirmVerdict] = useState<'ACCEPTED' | 'REJECTED' | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [remoteBrief, setRemoteBrief] = useState<WorkExecutiveBrief | null>(null);
  const [remoteBriefLoading, setRemoteBriefLoading] = useState(false);

  const localDetail = useMemo(() => resolveInspectorDetail(snapshot, selection), [snapshot, selection]);
  const localWorkObj = useMemo(() => (selection?.type === 'WORK' ? snapshot.works.find((w) => w.id === selection.id) || null : null), [selection, snapshot.works]);
  useEffect(() => {
    let alive = true; setRemoteBrief(null);
    if (!inspectorOpen || selection?.type !== 'WORK' || localWorkObj) { setRemoteBriefLoading(false); return; }
    setRemoteBriefLoading(true);
    void callWorkBridge(`/works/${encodeURIComponent(selection.id)}/brief`, 'GET').then((res) => {
      if (!alive) return;
      if (res.ok && res.data && typeof res.data === 'object') setRemoteBrief(res.data as WorkExecutiveBrief);
      setRemoteBriefLoading(false);
    });
    return () => { alive = false; };
  }, [inspectorOpen, selection?.type, selection?.id, localWorkObj]);
  const activeWorkObj = useMemo<WorkItem | null>(() => {
    if (localWorkObj) return localWorkObj;
    if (selection?.type === 'WORK' && remoteBrief) return { id: remoteBrief.workId || selection.id, title: remoteBrief.problemTitle || selection.id, executiveBrief: remoteBrief, mission: remoteBrief.phenomenon || remoteBrief.problemTitle, domain: remoteBrief.categoryLabel || 'Vận hành hệ thống', state: 'HOLD_PENDING', rawState: remoteBrief.statusHuman || 'UNKNOWN', needsRon: true, priority: remoteBrief.quadrant === 'Q1_LAM_NGAY' ? 'P0' : 'P1', ownerActorId: 'AIOS_EXEC', sessionId: null, verifierId: remoteBrief.verifierId || null, workflowId: 'LIVE_DB', blockIds: [], expected: remoteBrief.phenomenon, actual: remoteBrief.deliveredSummary, blocker: remoteBrief.keyPoint, dependencies: [], checkpoint: remoteBrief.statusHuman, evidenceRefs: remoteBrief.evidenceFiles || [], evidenceLevel: remoteBrief.verificationId ? 'E3' : 'E1', authorityCeiling: 'T4 Sovereign', updatedAt: new Date().toISOString(), nextAction: remoteBrief.recommendedAction, provenance: { sourceLabel: 'AIOS.db (LIVE BRIEF)', sourceUrlOrPath: `/works/${selection.id}/brief`, capturedAt: new Date().toISOString(), mode: 'CONNECTED' } };
    return null;
  }, [localWorkObj, selection, remoteBrief]);
  const activeBrief = activeWorkObj?.executiveBrief || remoteBrief || null;
  const detail = useMemo(() => {
    if (localDetail) return localDetail;
    if (selection?.type === 'WORK' && remoteBrief) return { id: remoteBrief.workId || selection.id, entityType: 'WORK' as const, title: remoteBrief.problemTitle || selection.id, subtitle: `${remoteBrief.categoryLabel} · ${remoteBrief.quadrantLabel} (${remoteBrief.quadrantDesc})`, statusLabel: remoteBrief.statusHuman, statusLevel: remoteBrief.verificationId ? ('accent' as const) : ('warning' as const), summary: remoteBrief.phenomenon, expected: remoteBrief.phenomenon, actual: remoteBrief.deliveredSummary, owner: remoteBrief.verifierId ? `Verifier: ${remoteBrief.verifierId}` : 'AIOS_DB', authority: 'T4 Sovereign', blocker: remoteBrief.keyPoint, dependencies: [], evidence: remoteBrief.evidenceFiles || [], history: remoteBrief.handoffId ? `Handoff: ${remoteBrief.handoffId}` : 'Nạp trực tiếp từ AIOS.db', nextAction: remoteBrief.recommendedAction, provenance: 'AIOS.db (LIVE BRIEF)', crossLinks: [] };
    return null;
  }, [localDetail, selection, remoteBrief]);

  // Sibling navigation list for Prev / Next rapid executive review
  const siblingIds = useMemo(() => {
    if (!selection) return [] as string[];
    if (selection.type === 'DECISION') {
      return snapshot.decisions.map((d) => d.id);
    }
    if (selection.type === 'WORK') {
      return snapshot.works.map((w) => w.id);
    }
    if (selection.type === 'BLOCK') {
      return snapshot.blocks.map((b) => b.id);
    }
    return [] as string[];
  }, [selection, snapshot.decisions, snapshot.works, snapshot.blocks]);

  const currentIdx = selection ? siblingIds.indexOf(selection.id) : -1;
  const canPrev = currentIdx > 0;
  const canNext = currentIdx >= 0 && currentIdx < siblingIds.length - 1;

  const goSibling = (delta: -1 | 1) => {
    if (!selection || currentIdx < 0) return;
    const nextId = siblingIds[currentIdx + delta];
    if (nextId) {
      selectEntity({ type: selection.type, id: nextId }, true);
    }
  };

  useEffect(() => {
    setConfirmVerdict(null);
    setActionMsg(null);
    setPreviewImage(null);
    setVerdictNote('');
    setTechFooterOpen(false);
  }, [selection?.type, selection?.id]);

  // Keyboard shortcuts: Esc to close, Left/Right arrows to cycle Prev/Next
  useEffect(() => {
    if (!inspectorOpen || !selection) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'Escape') {
        if (previewImage) {
          setPreviewImage(null);
        } else {
          setInspectorOpen(false);
        }
        return;
      }
      if (isTyping) return;
      if (e.key === 'ArrowLeft' && canPrev) {
        e.preventDefault();
        goSibling(-1);
      } else if (e.key === 'ArrowRight' && canNext) {
        e.preventDefault();
        goSibling(1);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [inspectorOpen, selection, previewImage, canPrev, canNext, currentIdx]);

  const evidenceItems = useMemo(() => {
    if (!detail) return [];
    return extractEvidenceItems(detail.evidence, [
      detail.summary,
      detail.actual,
      detail.expected,
      detail.nextAction,
    ]);
  }, [detail]);

  const actionableEvidence = useMemo(
    () => evidenceItems.filter((ev) => ev.kind !== 'DB_KEY'),
    [evidenceItems]
  );
  const technicalDbKeys = useMemo(
    () => evidenceItems.filter((ev) => ev.kind === 'DB_KEY'),
    [evidenceItems]
  );

  // Determine Demand Origin & GP-07 status for WORK / DECISION
  const demandOrigin = useMemo<DemandOriginKind | null>(() => {
    if (!detail) return null;
    if (detail.entityType === 'WORK') {
      const w = snapshot.works.find((item) => item.id === detail.id);
      return classifyDemandOrigin(detail.title, w?.domain ?? '', w?.mission ?? '');
    }
    if (detail.entityType === 'DECISION') {
      const d = snapshot.decisions.find((item) => item.id === detail.id);
      return classifyDemandOrigin(detail.title, d?.group ?? '', d?.mission ?? '');
    }
    return null;
  }, [detail, snapshot.works, snapshot.decisions]);

  const gp07Checklist = useMemo(() => {
    if (!detail) return [];
    const linkedWork =
      detail.entityType === 'WORK'
        ? snapshot.works.find((w) => w.id === detail.id)
        : detail.entityType === 'DECISION'
          ? snapshot.works.find(
              (w) => w.id === snapshot.decisions.find((d) => d.id === detail.id)?.workId
            )
          : null;
    const verRecord = linkedWork
      ? snapshot.verifications.find(
          (v) => v.workId === linkedWork.id || v.id === linkedWork.verifierId
        )
      : null;

    return [
      {
        label: 'Biên lai Verifier độc lập (GP-07)',
        passed: Boolean(verRecord && verRecord.verdict === 'VERIFIED'),
        note: verRecord
          ? `${verRecord.verifierActor} · ${verRecord.verdict}`
          : linkedWork?.rawState?.toUpperCase() === 'VERIFIED' || linkedWork?.state === 'VERIFIED'
            ? 'Trạng thái VERIFIED nhưng chưa có biên lai độc lập'
            : 'Chưa ghi nhận kiểm định chéo',
      },
      {
        label: 'Thẩm quyền & Phê duyệt Chủ quyền',
        passed:
          detail.statusLevel === 'nominal' ||
          /verified|accepted/i.test(detail.statusLabel),
        note: detail.authority || 'Sovereign T4 (Ron)',
      },
      {
        label: 'Bằng chứng thành phẩm (Link / File / Ảnh)',
        passed: actionableEvidence.length > 0,
        note:
          actionableEvidence.length > 0
            ? `${actionableEvidence.length} tệp/liên kết thực tế`
            : `${technicalDbKeys.length} khóa tra cứu DB (chưa đính kèm file/link)`,
      },
    ];
  }, [detail, snapshot.works, snapshot.verifications, actionableEvidence.length, technicalDbKeys.length]);

  // Auto-select first actionable Decision or Work when user opens Inspector from CommandBar with no selection
  useEffect(() => {
    if (!inspectorOpen || selection) return;
    if (snapshot.decisions.length > 0) {
      selectEntity({ type: 'DECISION', id: snapshot.decisions[0].id }, true);
    } else if (snapshot.works.length > 0) {
      selectEntity({ type: 'WORK', id: snapshot.works[0].id }, true);
    } else if (snapshot.blocks.length > 0) {
      selectEntity({ type: 'BLOCK', id: snapshot.blocks[0].id }, true);
    }
  }, [inspectorOpen, selection, snapshot.decisions, snapshot.works, snapshot.blocks, selectEntity]);

  if (!inspectorOpen || !selection) {
    return null;
  }

  const copyText = (key: string, value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(value);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  };

  const requireConfirm =
    config.mode === 'LIVE' ? settings.confirmLiveDecisions : settings.confirmMockDecisions;

  const triggerDecision = (verdict: 'ACCEPTED' | 'REJECTED') => {
    if (verdict === 'REJECTED' && requireConfirm) {
      setConfirmVerdict(verdict);
    } else {
      void handleDecisionAction(verdict);
    }
  };

  const handleDecisionAction = async (verdict: 'ACCEPTED' | 'REJECTED') => {
    if (!detail || detail.entityType !== 'DECISION') return;
    setActionBusy(true);
    setConfirmVerdict(null);
    setActionMsg(null);
    try {
      const noteText =
        verdictNote.trim() || `Sovereign decision via Center Peek (${verdict})`;
      const res = await adapter.actDecisionVerdict({
        decision_id: detail.id,
        verdict: verdict === 'ACCEPTED' ? 'APPROVE' : 'REJECT',
        sovereign_confirmed: true,
        note: noteText,
      });
      if (res.ok) {
        setActionMsg({
          ok: true,
          text: `Đã ghi nhận ${verdict === 'ACCEPTED' ? 'DUYỆT' : 'TỪ CHỐI'} cho ${shortIdDisplay(detail.id)}.`,
        });
        void refreshSnapshot();
      } else {
        setActionMsg({
          ok: false,
          text: res.error ?? 'Không thể ghi quyết định (Fail-Closed).',
        });
      }
    } catch (err) {
      setActionMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Lỗi kết nối khi ghi quyết định.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const traceStats = activeBrief?.traceStats ?? null;

  const hasRealBlocker =
    detail &&
    detail.blocker &&
    !/^(none|không có blocker|không có|—|unknown)/i.test(detail.blocker.trim());

  return (
    <div
      data-testid="inspector-center-peek"
      role="dialog"
      aria-modal="true"
      aria-label={detail?.title || 'Chi tiết hồ sơ'}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center pt-10 sm:p-4 md:p-6 bg-black/70 backdrop-blur-[3px] animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) setInspectorOpen(false);
      }}
    >
      <div className="relative w-full sm:w-[95vw] max-w-6xl max-h-[86vh] sm:h-auto sm:max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl overflow-hidden">
        {/* Top Executive Header Bar */}
        <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="px-2 py-0.5 rounded-md font-mono-tech text-[10.5px] font-bold uppercase tracking-wider bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] border border-[var(--accent-primary)]/30">
              {detail?.entityType ?? selection.type}
            </span>
            {demandOrigin && (
              <span
                className={`px-2 py-0.5 rounded-md font-mono-tech text-[10.5px] font-semibold border ${DEMAND_ORIGIN_META[demandOrigin].bgClass}`}
              >
                {DEMAND_ORIGIN_META[demandOrigin].label}
              </span>
            )}
            {activeBrief && (<><span className={`px-2 py-0.5 rounded-md font-mono-tech text-[10.5px] font-bold border ${activeBrief.quadrant === 'Q1_LAM_NGAY' ? 'border-red-500/45 bg-red-500/15 text-red-300' : activeBrief.quadrant === 'Q2_LEN_LICH' ? 'border-amber-500/45 bg-amber-500/15 text-amber-300' : 'border-sky-500/40 bg-sky-500/15 text-sky-300'}`}>{activeBrief.quadrantLabel}</span><span className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">{activeBrief.categoryLabel}</span></>)}
            <button
              type="button"
              onClick={() => copyText('header-id', detail?.id ?? selection.id)}
              title={detail?.id ?? selection.id}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-mono-tech text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <span>{shortIdDisplay(detail?.id ?? selection.id)}</span>
              {copiedKey === 'header-id' ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3 opacity-70" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {siblingIds.length > 1 && currentIdx >= 0 && (
              <div className="hidden sm:inline-flex items-center gap-1 mr-1 px-1.5 py-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => goSibling(-1)}
                  title="Mục trước (←)"
                  className="p-1 rounded hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-tech text-[11px] text-[var(--text-muted)] px-1 tabular-nums">
                  {currentIdx + 1} / {siblingIds.length}
                </span>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => goSibling(1)}
                  title="Mục kế tiếp (→)"
                  className="p-1 rounded hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setInspectorOpen(false)}
              aria-label={bi('Đóng cửa sổ chi tiết', 'Close detail modal')}
              className="h-8 w-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body Content */}
        {!detail ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2">
            <Database className="w-8 h-8 text-[var(--text-muted)] opacity-60" />
            <div className="text-[14px] font-semibold">
              {remoteBriefLoading ? 'Đang tải hồ sơ chi tiết từ AIOS.db...' : bi('Không tìm thấy hồ sơ chi tiết', 'Entity detail not found')}
            </div>
            <p className="text-[12.5px] text-[var(--text-muted)] max-w-md">
              {remoteBriefLoading ? `Đang tổng hợp dữ liệu bàn giao, kiểm định và nhật ký cho ${selection.id}...` : `Mã ${selection.id} không tồn tại trong AIOS.db hoặc kết nối Bridge tạm gián đoạn.`}
            </p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            {/* LEFT COLUMN (65%): Executive Reading Pane */}
            <div className="lg:col-span-8 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5 lg:border-r border-[var(--border-hairline)]">
              {/* Title & Status */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">Trạng thái:</span><StatusIndicator level={detail.statusLevel} label={detail.statusLabel} />
                  {detail.subtitle && (
                    <span className="font-mono-tech text-[11px] text-[var(--text-muted)] break-all">
                      {detail.subtitle}
                    </span>
                  )}
                </div>
                <h2 className="text-[18px] sm:text-[20px] font-semibold leading-snug tracking-tight text-[var(--text-primary)] break-words">
                  {detail.title}
                </h2>
                {detail.summary && detail.summary !== detail.expected && (
                  <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                    {detail.summary}
                  </p>
                )}
              </div>

              {traceStats && (traceStats.totalSteps > 0 || activeBrief?.verificationId || activeBrief?.handoffId) && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px]">
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2"><div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Tiến trình thực thi</div><div className="mt-0.5 font-mono-tech text-[14px] font-bold text-[var(--text-primary)] tabular-nums">{traceStats.totalSteps} bước</div></div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2"><div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Tỷ lệ sạch</div><div className={`mt-0.5 font-mono-tech text-[14px] font-bold tabular-nums ${traceStats.cleanPct >= 90 ? 'text-emerald-400' : traceStats.cleanPct >= 75 ? 'text-amber-400' : 'text-[var(--data-coral)]'}`}>{traceStats.cleanPct}%</div></div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2"><div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Tệp thành phẩm</div><div className="mt-0.5 font-mono-tech text-[14px] font-bold text-sky-400 tabular-nums">{traceStats.touchedFilesCount} tệp</div></div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2"><div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Lỗi / Sự cố</div><div className={`mt-0.5 font-mono-tech text-[14px] font-bold tabular-nums ${traceStats.errSteps > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{traceStats.errSteps} lỗi</div></div>
                </div>
              )}

              {/* 3-Line Executive Summary: Goal · Actual · Risk/Next */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-1">
                  <div className="text-[10.5px] font-mono-tech uppercase tracking-wider text-[var(--text-muted)]">
                    Khái quát & Mục tiêu:
                  </div>
                  <div className="text-[12.5px] text-[var(--text-primary)] leading-snug break-words [overflow-wrap:anywhere]">
                    {detail.expected || 'Chưa ghi nhận mục tiêu.'}
                  </div>
                </div>
                <div className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-1">
                  <div className="text-[10.5px] font-mono-tech uppercase tracking-wider text-[var(--text-muted)]">
                    Nội dung đã bàn giao:
                  </div>
                  <div className="text-[12.5px] text-[var(--text-primary)] leading-snug break-words [overflow-wrap:anywhere]">
                    {detail.actual || 'Chưa có kết quả thực tế.'}
                  </div>
                </div>
                <div
                  className={`min-w-0 overflow-hidden rounded-xl border p-3 space-y-1.5 ${
                    hasRealBlocker
                      ? 'border-[var(--data-coral)]/45 bg-[var(--data-coral)]/8'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div
                    className={`text-[10.5px] font-mono-tech uppercase tracking-wider flex items-center gap-1 ${
                      hasRealBlocker ? 'text-[var(--data-coral)] font-semibold' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {hasRealBlocker && <AlertTriangle className="w-3 h-3 shrink-0" />}
                    <span className="truncate">{hasRealBlocker ? 'Điểm then chốt:' : 'Bước kế tiếp:'}</span>
                  </div>
                  {activeBrief ? (
                    <div className="space-y-2 text-[12.5px] leading-snug min-w-0">
                      <div className="text-[var(--text-primary)] break-words [overflow-wrap:anywhere]">{activeBrief.keyPoint}</div>
                      {activeBrief.recommendedAction && (<div className="pt-1.5 border-t border-[var(--border-hairline)] text-[11.5px] text-[var(--accent-kicker)] font-medium break-words [overflow-wrap:anywhere]">Đề xuất: {activeBrief.recommendedAction}</div>)}
                    </div>
                  ) : hasRealBlocker ? (() => {
                    const whoParts = [
                      detail.owner && detail.owner !== 'UNKNOWN' ? detail.owner : '',
                      detail.authority && detail.authority !== '—' ? detail.authority : '',
                    ].filter(Boolean);
                    const blockerWho = whoParts.length > 0 ? whoParts.join(' · ') : 'Chưa xác định';
                    const isoMatch = `${detail.history || ''} ${detail.provenance || ''}`.match(
                      /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?/
                    );
                    let blockerWhen = 'Chưa ghi nhận thời gian';
                    if (isoMatch) {
                      const d = new Date(isoMatch[0]);
                      if (!Number.isNaN(d.getTime())) {
                        const fmt = new Intl.DateTimeFormat('vi-VN', {
                          timeZone: 'Asia/Ho_Chi_Minh',
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        }).format(d);
                        blockerWhen = `${fmt.replace(',', '')} (+07)`;
                      }
                    }
                    return (
                      <div className="space-y-1.5 text-[12px] leading-snug min-w-0">
                        <div className="flex items-start gap-1.5 min-w-0">
                          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--data-coral)]/90 shrink-0 w-[54px] whitespace-nowrap pt-0.5">
                            Ai:
                          </span>
                          <span className="min-w-0 flex-1 text-[var(--text-primary)] font-medium break-words [overflow-wrap:anywhere]">
                            {blockerWho}
                          </span>
                        </div>
                        <div className="flex items-start gap-1.5 min-w-0">
                          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--data-coral)]/90 shrink-0 w-[54px] whitespace-nowrap pt-0.5">
                            Cái gì:
                          </span>
                          <span className="min-w-0 flex-1 text-[var(--text-primary)] break-words [overflow-wrap:anywhere]">
                            {detail.blocker}
                          </span>
                        </div>
                        <div className="flex items-start gap-1.5 min-w-0">
                          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--data-coral)]/90 shrink-0 w-[54px] whitespace-nowrap pt-0.5">
                            Khi nào:
                          </span>
                          <span className="min-w-0 flex-1 font-mono-tech text-[11px] text-[var(--text-secondary)] break-words [overflow-wrap:anywhere]">
                            {blockerWhen}
                          </span>
                        </div>
                      </div>
                    );
                  })() : (
                    <div className="text-[12.5px] text-[var(--text-primary)] leading-snug break-words [overflow-wrap:anywhere]">
                      {detail.nextAction || 'Không có điểm nghẽn.'}
                    </div>
                  )}
                </div>
              </div>

              {/* GP-07 Verification Checklist */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                    <ShieldCheck className="w-4 h-4 text-[var(--accent-kicker)]" />
                    <span>Kiểm định độc lập GP-07</span>
                  </div>
                  <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                    {gp07Checklist.filter((c) => c.passed).length}/{gp07Checklist.length} đạt
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {gp07Checklist.map((item) => (
                    <div key={item.label} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                            item.passed ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                            {item.label}
                          </div>
                          <div className="text-[11.5px] text-[var(--text-secondary)] break-words">
                            {item.note}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-mono-tech text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
                          item.passed
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-amber-500/15 text-amber-400'
                        }`}
                      >
                        {item.passed ? 'PASS' : 'CHỜ'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actionable Evidence & Deliverables */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                    Bằng chứng & Thành phẩm ({actionableEvidence.length})
                  </h3>
                </div>

                {actionableEvidence.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 px-3.5 py-3 text-[12px] text-[var(--text-muted)]">
                    Chưa có tệp thành phẩm, ảnh chụp hoặc liên kết báo cáo đính kèm trực tiếp.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {actionableEvidence.map((ev, idx) => (
                      <div
                        key={`${ev.raw}-${idx}`}
                        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {ev.kind === 'LINK' && <Link2 className="w-4 h-4 text-blue-400 shrink-0" />}
                          {ev.kind === 'IMAGE' && <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />}
                          {ev.kind === 'FILE' && <FileCode2 className="w-4 h-4 text-[var(--accent-kicker)] shrink-0" />}
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-medium text-[var(--text-primary)] truncate">
                              {ev.label}
                            </div>
                            <div className="text-[10.5px] font-mono-tech text-[var(--text-muted)] truncate">
                              {ev.raw}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {ev.kind === 'IMAGE' && ev.href && (
                            <button
                              type="button"
                              onClick={() => setPreviewImage(ev.href!)}
                              className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] font-medium cursor-pointer"
                            >
                              Xem ảnh
                            </button>
                          )}
                          {ev.kind === 'LINK' && ev.href && (
                            <a
                              href={ev.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] font-medium inline-flex items-center gap-1"
                            >
                              <span>Mở</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => copyText(`ev-${idx}`, ev.raw)}
                            className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedKey === `ev-${idx}` ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span>Đã chép</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Chép</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Collapsible Technical DB Keys Footer */}
                {technicalDbKeys.length > 0 && (
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setTechFooterOpen((v) => !v)}
                      className="w-full px-3.5 py-2 flex items-center justify-between text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <span className="font-mono-tech">
                        Khóa kỹ thuật & Dữ liệu gốc ({technicalDbKeys.length})
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          techFooterOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {techFooterOpen && (
                      <div className="px-3.5 pb-3 pt-1 space-y-1.5 border-t border-[var(--border-hairline)]">
                        {technicalDbKeys.map((k, idx) => (
                          <div
                            key={`${k.raw}-${idx}`}
                            className="flex items-center justify-between gap-2 text-[11px] font-mono-tech text-[var(--text-secondary)]"
                          >
                            <span className="truncate">{k.raw}</span>
                            <button
                              type="button"
                              onClick={() => copyText(`db-${idx}`, k.raw)}
                              className="shrink-0 px-2 py-0.5 rounded border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-[10.5px] cursor-pointer"
                            >
                              {copiedKey === `db-${idx}` ? 'Đã chép' : 'Chép'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Cross-links */}
              {detail.crossLinks.length > 0 && (
                <div className="space-y-2 pb-2">
                  <div className="text-[11.5px] font-semibold text-[var(--text-muted)]">
                    Liên kết hồ sơ liên quan
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {detail.crossLinks.map((cl, idx) => (
                      <button
                        key={`${cl.label}-${idx}`}
                        type="button"
                        onClick={() => {
                          if (cl.selection) {
                            selectEntity(cl.selection, true);
                          } else {
                            navigate(cl.moduleId);
                            setInspectorOpen(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                      >
                        <Layers className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
                        <span>{cl.label}</span>
                        <ArrowUpRight className="w-3 h-3 opacity-60" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN (35%): Sticky Action & Metadata Rail */}
            <aside className="lg:col-span-4 min-h-0 overflow-y-auto p-4 sm:p-5 bg-[var(--bg-canvas)]/55 space-y-4">
              {/* Executive Sovereign Action Card for WORK (In-Place Approve/Hold/Resume + Q1-Q4) */}
              {activeWorkObj && (<WorkSovereignActionCard work={activeWorkObj} onChanged={() => { void refreshSnapshot(); }} />)}

              {/* Sovereign Decision Action Card */}
              {detail.entityType === 'DECISION' && (
                <div className="rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-surface)] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                      Phê duyệt Chủ quyền (T4)
                    </span>
                    <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                      {config.mode}
                    </span>
                  </div>

                  <textarea
                    rows={2}
                    value={verdictNote}
                    onChange={(e) => setVerdictNote(e.target.value)}
                    placeholder="Ghi chú quyết định cho AIOS.db (không bắt buộc)..."
                    className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] resize-none"
                  />

                  {actionMsg && (
                    <div
                      className={`rounded-lg px-2.5 py-2 text-[11.5px] border ${
                        actionMsg.ok
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                          : 'border-[var(--data-coral)]/45 bg-[var(--data-coral)]/10 text-[var(--data-coral)]'
                      }`}
                    >
                      {actionMsg.text}
                    </div>
                  )}

                  {confirmVerdict ? (
                    <div className="rounded-lg border border-amber-500/45 bg-amber-500/10 p-2.5 space-y-2">
                      <div className="text-[11.5px] font-semibold text-amber-400">
                        Xác nhận {confirmVerdict === 'ACCEPTED' ? 'DUYỆT' : 'TỪ CHỐI'} ({config.mode})?
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleDecisionAction(confirmVerdict)}
                          className="flex-1 h-8 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {actionBusy ? 'Đang ghi...' : 'Xác nhận ngay'}
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => setConfirmVerdict(null)}
                          className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => triggerDecision('ACCEPTED')}
                        className="h-9 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 hover:opacity-95 transition-opacity"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Duyệt</span>
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => triggerDecision('REJECTED')}
                        className="h-9 rounded-lg border border-[var(--data-coral)]/60 text-[var(--data-coral)] hover:bg-[var(--data-coral)]/15 text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <X className="w-4 h-4" />
                        <span>Từ chối</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Compact Executive Metadata Card */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2.5 text-[12px]">
                <div className="text-[11px] font-mono-tech uppercase tracking-wider text-[var(--text-muted)]">
                  Thông tin hồ sơ
                </div>
                <dl className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <dt className="text-[var(--text-muted)] shrink-0">Phụ trách:</dt>
                    <dd className="font-mono-tech text-[11.5px] text-[var(--text-primary)] text-right break-all">
                      {detail.owner || 'UNKNOWN'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="text-[var(--text-muted)] shrink-0">Thẩm quyền:</dt>
                    <dd className="font-mono-tech text-[11.5px] text-[var(--text-primary)] text-right">
                      {detail.authority || '—'}
                    </dd>
                  </div>
                  {demandOrigin && (
                    <div className="flex items-start justify-between gap-2">
                      <dt className="text-[var(--text-muted)] shrink-0">Phân loại:</dt>
                      <dd className="text-right font-medium text-[var(--text-primary)]">
                        {DEMAND_ORIGIN_META[demandOrigin].label}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <dt className="text-[var(--text-muted)] shrink-0">Nguồn dữ liệu:</dt>
                    <dd className="font-mono-tech text-[11px] text-[var(--text-secondary)] text-right break-all">
                      {detail.provenance || 'LIVE_AIOS_DB'}
                    </dd>
                  </div>
                  {detail.history && (
                    <div className="pt-1.5 border-t border-[var(--border-hairline)]">
                      <dt className="text-[10.5px] text-[var(--text-muted)] mb-0.5">Cập nhật:</dt>
                      <dd className="text-[11.5px] text-[var(--text-secondary)] leading-snug break-words">
                        {detail.history}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* AI Assistant Quick Handoff */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    openWithPrompt(
                      `Phân tích nhanh ${detail.entityType} ${detail.id} (${detail.title}): rủi ro, bằng chứng còn thiếu và đề xuất hành động cho Ron.`
                    );
                    setInspectorOpen(false);
                  }}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
                  <span>Hỏi AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pinContext({
                      kind:
                        detail.entityType === 'WORK' || detail.entityType === 'DECISION'
                          ? 'WORK'
                          : detail.entityType === 'SESSION'
                            ? 'AGENT'
                            : 'EVIDENCE',
                      refId: detail.id,
                      label: detail.title,
                      summary: detail.summary || detail.actual || detail.expected || detail.statusLabel,
                      sourceState: config.mode === 'LIVE' ? 'LIVE' : 'DEMO',
                    });
                  }}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Pin className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>Ghim ngữ cảnh</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Mobile Sticky Bottom Navigation Bar */}
        {siblingIds.length > 1 && currentIdx >= 0 && (
          <div className="sm:hidden shrink-0 flex items-center justify-between gap-2 px-4 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => goSibling(-1)}
              className="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Trước</span>
            </button>
            <span className="font-mono-tech text-[11.5px] text-[var(--text-muted)] tabular-nums">
              {currentIdx + 1} / {siblingIds.length}
            </span>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => goSibling(1)}
              className="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-35"
            >
              <span>Kế tiếp</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Image Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[80] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <img
            src={previewImage}
            alt="Evidence preview"
            className="max-w-full max-h-[85vh] rounded-xl border border-[var(--border-strong)] shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
