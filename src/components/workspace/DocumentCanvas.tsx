import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Check,
  Code2,
  FileText,
  Heading2,
  KanbanSquare,
  ListChecks,
  MessageSquareText,
  Minus,
  Plus,
  Scale,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  Type,
} from 'lucide-react';
import { filterSlashCommands, type DocBlock, type DocBlockType, type SlashCommandItem } from '../../core/workspaceDocs';
import { useWorkspace } from '../../state/WorkspaceContext';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useI18n } from '../../i18n/I18nContext';

export const DocumentCanvas: React.FC = () => {
  const { locale, bi } = useI18n();
  const { snapshot } = useControlCenter();
  const {
    activeDocument,
    updateDocumentTitle,
    toggleDocFavorite,
    updateDocBlock,
    insertDocBlockAfter,
    deleteDocBlock,
    openSystemModule,
    sendChatPrompt,
  } = useWorkspace();

  const [slashTargetBlockId, setSlashTargetBlockId] = useState<string | null>(null);
  const [slashQuery, setSlashQuery] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const slashMenuRef = useRef<HTMLDivElement | null>(null);

  const slashGroups = useMemo(() => filterSlashCommands(slashQuery), [slashQuery]);

  // Close slash menu on outside click or Escape
  useEffect(() => {
    if (!slashTargetBlockId) return;
    const onDocClick = (e: MouseEvent) => {
      if (slashMenuRef.current && !slashMenuRef.current.contains(e.target as Node)) {
        setSlashTargetBlockId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSlashTargetBlockId(null);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [slashTargetBlockId]);

  const handleBlockInput = (block: DocBlock, nextValue: string) => {
    updateDocBlock(activeDocument.id, block.id, { content: nextValue });
    if (nextValue.startsWith('/')) {
      setSlashTargetBlockId(block.id);
      setSlashQuery(nextValue);
    } else if (slashTargetBlockId === block.id) {
      setSlashTargetBlockId(null);
      setSlashQuery('');
    }
  };

  const applySlashCommand = (block: DocBlock, cmd: SlashCommandItem) => {
    setSlashTargetBlockId(null);
    setSlashQuery('');

    if (cmd.tier === 'ai') {
      // Clear the slash trigger text if the block only had the command
      if (block.content.startsWith('/')) {
        updateDocBlock(activeDocument.id, block.id, { content: '' });
      }
      const prompt = locale === 'vi' ? cmd.aiPromptVi ?? cmd.labelVi : cmd.aiPromptEn ?? cmd.labelEn;
      void sendChatPrompt(prompt, true);
      return;
    }

    if (cmd.blockType) {
      if (block.content.startsWith('/') || block.content.trim() === '') {
        updateDocBlock(activeDocument.id, block.id, {
          type: cmd.blockType,
          content: cmd.blockType === 'divider' ? '' : '',
          checked: cmd.blockType === 'todo' ? false : undefined,
        });
      } else {
        insertDocBlockAfter(activeDocument.id, block.id, cmd.blockType, '');
      }
    }
  };

  const getBlockIcon = (type?: DocBlockType) => {
    switch (type) {
      case 'h2':
        return <Heading2 className="w-4 h-4 shrink-0" />;
      case 'todo':
        return <ListChecks className="w-4 h-4 shrink-0" />;
      case 'callout':
        return <MessageSquareText className="w-4 h-4 shrink-0" />;
      case 'code':
        return <Code2 className="w-4 h-4 shrink-0" />;
      case 'divider':
        return <Minus className="w-4 h-4 shrink-0" />;
      default:
        return <Type className="w-4 h-4 shrink-0" />;
    }
  };

  const p0Count = snapshot.gaps.filter((g) => g.severity === 'P0').length;

  return (
    <article
      data-testid="document-canvas"
      data-full-width={activeDocument.fullWidth ? 'true' : 'false'}
      className={`w-full mx-auto px-4 sm:px-8 pt-6 pb-28 md:pb-16 min-w-0 transition-[max-width] duration-200 ${
        activeDocument.fullWidth ? 'max-w-none' : 'max-w-[720px]'
      }`}
    >
      {/* Document Top Metadata Line (Clean unboxed typography, zero pills) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border-hairline)] text-[13px] text-[var(--text-muted)]">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {activeDocument.category === 'meeting'
              ? bi('Live Voice & Biên bản', 'Live Voice & Meetings')
              : activeDocument.category === 'project'
                ? bi('Dự án & Hồ sơ', 'Project & Dossier')
                : bi('Không gian làm việc', 'Workspace')}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{activeDocument.updatedAt}</span>
          <span aria-hidden="true">·</span>
          <span>
            {activeDocument.fullWidth
              ? bi('Toàn chiều rộng', 'Full width')
              : bi('Chuẩn đọc 720px', '720px reading width')}
          </span>
        </div>

        <button
          type="button"
          onClick={() => toggleDocFavorite(activeDocument.id)}
          aria-label={activeDocument.favorite ? bi('Bỏ yêu thích tài liệu', 'Remove from favorites') : bi('Thêm vào yêu thích', 'Add to favorites')}
          className="min-h-[44px] min-w-[44px] md:min-h-[30px] md:min-w-0 px-2 inline-flex items-center justify-center gap-1.5 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <Star
            className="w-3.5 h-3.5"
            fill={activeDocument.favorite ? 'var(--accent-primary)' : 'none'}
            stroke={activeDocument.favorite ? 'var(--accent-primary)' : 'currentColor'}
          />
          <span className="hidden sm:inline">
            {activeDocument.favorite ? bi('Đã ghim', 'Starred') : bi('Yêu thích', 'Favorite')}
          </span>
        </button>
      </div>

      {/* Real Semantic H1 (Exact 40px bold per Notion AI Typography standard) */}
      <div className="mb-6">
        {editingTitle ? (
          <input
            type="text"
            autoFocus
            value={activeDocument.title}
            onChange={(e) => updateDocumentTitle(activeDocument.id, e.target.value)}
            onBlur={() => setEditingTitle(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') setEditingTitle(false);
            }}
            aria-label={bi('Tiêu đề tài liệu', 'Document title')}
            className="w-full bg-transparent text-[40px] leading-[1.15] font-bold tracking-[-0.025em] text-[var(--text-primary)] focus:outline-none border-b border-[var(--accent-primary)] pb-1"
          />
        ) : (
          <h1
            onClick={() => setEditingTitle(true)}
            title={bi('Nhấn để chỉnh sửa tiêu đề trang', 'Click to edit page title')}
            className="text-[40px] leading-[1.15] font-bold tracking-[-0.025em] text-[var(--text-primary)] text-balance break-words cursor-text hover:opacity-90"
          >
            {activeDocument.title || bi('Trang chưa đặt tên', 'Untitled page')}
          </h1>
        )}
      </div>

      {/* Interactive Document Blocks (H2 22px, Body 16px, Todo 44px touch on mobile, Callout, Code, Divider) */}
      <div className="space-y-3">
        {activeDocument.blocks.map((block) => {
          const isSlashOpen = slashTargetBlockId === block.id;
          return (
            <div key={block.id} className="group relative min-w-0">
              <div className="flex items-start gap-1.5 min-w-0">
                {/* Quick Slash Trigger Button on Hover */}
                <button
                  type="button"
                  onClick={() => {
                    setSlashTargetBlockId(isSlashOpen ? null : block.id);
                    setSlashQuery('/');
                  }}
                  aria-label={bi('Mở menu lệnh gạch chéo (/)', 'Open slash command menu (/)')}
                  title={bi('Chèn khối hoặc gọi AI (/)', 'Insert block or ask AI (/)')}
                  className="mt-1 shrink-0 min-h-[44px] min-w-[44px] md:min-h-[26px] md:min-w-[26px] inline-flex items-center justify-center text-[var(--text-muted)] md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-opacity cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>

                {/* Block Content Renderer */}
                <div className="flex-1 min-w-0">
                  {block.type === 'h2' && (
                    <input
                      type="text"
                      value={block.content}
                      onChange={(e) => handleBlockInput(block, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          insertDocBlockAfter(activeDocument.id, block.id, 'paragraph', '');
                        }
                      }}
                      placeholder={bi('Tiêu đề mục (H2)...', 'Heading 2...')}
                      aria-label={bi('Tiêu đề mục H2', 'Section heading H2')}
                      className="w-full bg-transparent text-[22px] leading-[1.3] font-semibold tracking-[-0.015em] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none pt-2 pb-1"
                    />
                  )}

                  {block.type === 'paragraph' && (
                    <textarea
                      rows={Math.max(1, Math.ceil((block.content.length || 1) / 68))}
                      value={block.content}
                      onChange={(e) => handleBlockInput(block, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          insertDocBlockAfter(activeDocument.id, block.id, 'paragraph', '');
                        }
                      }}
                      placeholder={bi('Gõ "/" để mở Gợi ý AI hoặc chèn khối cơ bản...', 'Type "/" for AI suggestions or basic blocks...')}
                      aria-label={bi('Nội dung đoạn văn', 'Paragraph text')}
                      className="w-full bg-transparent text-[16px] leading-[1.65] text-[var(--text-secondary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:text-[var(--text-primary)] resize-none py-0.5"
                    />
                  )}

                  {block.type === 'todo' && (
                    <div className="flex items-start gap-2 py-0.5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={!!block.checked}
                        aria-label={
                          block.checked
                            ? bi(`Bỏ đánh dấu hoàn thành: ${block.content}`, `Mark incomplete: ${block.content}`)
                            : bi(`Đánh dấu hoàn thành: ${block.content}`, `Mark complete: ${block.content}`)
                        }
                        onClick={() => updateDocBlock(activeDocument.id, block.id, { checked: !block.checked })}
                        className="shrink-0 min-h-[44px] min-w-[44px] md:min-h-[26px] md:min-w-[26px] inline-flex items-center justify-center cursor-pointer"
                      >
                        <span
                          className={`w-[18px] h-[18px] border flex items-center justify-center transition-colors ${
                            block.checked
                              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                              : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                          }`}
                        >
                          {block.checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                      </button>
                      <input
                        type="text"
                        value={block.content}
                        onChange={(e) => handleBlockInput(block, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            insertDocBlockAfter(activeDocument.id, block.id, 'todo', '');
                          }
                        }}
                        placeholder={bi('Việc cần làm...', 'To-do item...')}
                        aria-label={bi('Nội dung việc cần làm', 'To-do item text')}
                        className={`flex-1 bg-transparent text-[16px] leading-[1.6] focus:outline-none pt-2 md:pt-0 ${
                          block.checked
                            ? 'line-through text-[var(--text-muted)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      />
                    </div>
                  )}

                  {block.type === 'callout' && (
                    <div className="p-4 border border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-start gap-3">
                      <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-1" aria-hidden="true" />
                      <textarea
                        rows={Math.max(2, Math.ceil((block.content.length || 1) / 62))}
                        value={block.content}
                        onChange={(e) => handleBlockInput(block, e.target.value)}
                        aria-label={bi('Nội dung ghi chú nổi bật', 'Callout content')}
                        className="w-full bg-transparent text-[15px] leading-[1.6] text-[var(--text-primary)] focus:outline-none resize-none"
                      />
                    </div>
                  )}

                  {block.type === 'code' && (
                    <div className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      <textarea
                        rows={Math.max(2, Math.ceil((block.content.length || 1) / 60))}
                        value={block.content}
                        onChange={(e) => handleBlockInput(block, e.target.value)}
                        aria-label={bi('Khối mã lệnh', 'Code block content')}
                        className="w-full bg-transparent font-mono-tech text-[13px] leading-relaxed text-[var(--text-primary)] focus:outline-none resize-none"
                      />
                    </div>
                  )}

                  {block.type === 'divider' && (
                    <div className="py-4">
                      <hr className="border-t border-[var(--border-hairline)]" />
                    </div>
                  )}
                </div>

                {/* Delete block button */}
                <button
                  type="button"
                  onClick={() => deleteDocBlock(activeDocument.id, block.id)}
                  aria-label={bi('Xóa khối này', 'Delete block')}
                  className="mt-1 shrink-0 min-h-[44px] min-w-[44px] md:min-h-[26px] md:min-w-[26px] inline-flex items-center justify-center text-[var(--text-muted)] md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 hover:text-[var(--data-coral)] transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 2-TIER SLASH COMMAND MENU (Tier 1: AI Suggestions ABOVE Tier 2: Basic Blocks) */}
              {isSlashOpen && (
                <div
                  ref={slashMenuRef}
                  data-testid="slash-command-menu"
                  role="menu"
                  aria-label={bi('Menu lệnh gạch chéo', 'Slash command menu')}
                  className="mt-1.5 ml-0 md:ml-8 w-full max-w-[380px] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl z-30 divide-y divide-[var(--border-hairline)]"
                >
                  {/* TIER 1: GỢI Ý AI */}
                  {slashGroups.ai.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[12px] font-semibold text-[var(--accent-kicker)] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{bi('Gợi ý AI', 'AI Suggestions')}</span>
                      </div>
                      <div className="space-y-0.5 mt-0.5">
                        {slashGroups.ai.map((cmd) => (
                          <button
                            key={cmd.id}
                            type="button"
                            role="menuitem"
                            onClick={() => applySlashCommand(block, cmd)}
                            className="w-full min-h-[44px] md:min-h-[36px] px-2.5 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-start gap-2.5 cursor-pointer"
                          >
                            <Bot className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug">
                                {locale === 'vi' ? cmd.labelVi : cmd.labelEn}
                              </div>
                              <div className="text-[12px] text-[var(--text-muted)] truncate">
                                {locale === 'vi' ? cmd.descriptionVi : cmd.descriptionEn}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TIER 2: KHỐI CƠ BẢN */}
                  {slashGroups.basic.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[12px] font-semibold text-[var(--text-muted)]">
                        {bi('Khối cơ bản', 'Basic Blocks')}
                      </div>
                      <div className="space-y-0.5 mt-0.5">
                        {slashGroups.basic.map((cmd) => (
                          <button
                            key={cmd.id}
                            type="button"
                            role="menuitem"
                            onClick={() => applySlashCommand(block, cmd)}
                            className="w-full min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-start gap-2.5 cursor-pointer"
                          >
                            <span className="text-[var(--text-secondary)] mt-0.5">{getBlockIcon(cmd.blockType)}</span>
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-medium text-[var(--text-primary)] leading-snug">
                                {locale === 'vi' ? cmd.labelVi : cmd.labelEn}
                              </div>
                              <div className="text-[12px] text-[var(--text-muted)] truncate">
                                {locale === 'vi' ? cmd.descriptionVi : cmd.descriptionEn}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {slashGroups.ai.length === 0 && slashGroups.basic.length === 0 && (
                    <div className="p-3 text-[13px] text-[var(--text-muted)]">
                      {bi('Không tìm thấy lệnh khớp.', 'No matching commands.')}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Block Bar */}
      <div className="mt-4 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            const last = activeDocument.blocks[activeDocument.blocks.length - 1];
            const newId = insertDocBlockAfter(activeDocument.id, last?.id ?? '', 'paragraph', '');
            setSlashTargetBlockId(newId);
            setSlashQuery('/');
          }}
          className="min-h-[44px] md:min-h-[32px] px-3 border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{bi('Thêm khối hoặc gọi AI (/)', 'Add block or Ask AI (/)')}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            void sendChatPrompt(
              bi(
                'Hãy tóm tắt tài liệu đang mở thành 3 gạch đầu dòng và đề xuất 1 bước tiếp theo cho cổng Q0.',
                'Summarize the active document in 3 bullets and propose 1 next step for the Q0 gate.'
              ),
              true
            )
          }
          className="min-h-[44px] md:min-h-[32px] px-3 border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[13px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>{bi('Tóm tắt trang bằng AI', 'Summarize with AI')}</span>
        </button>
      </div>

      {/* Embedded Live RON-SHO System Telemetry Strip (1-Click Jump into M01–M11) */}
      <section className="mt-10 pt-6 border-t border-[var(--border-hairline)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            {bi('Bảng điều khiển hệ thống RON-SHO (M01–M11)', 'RON-SHO System Control Center (M01–M11)')}
          </h2>
          <button
            type="button"
            onClick={() => openSystemModule('M01_EXECUTIVE')}
            className="min-h-[44px] md:min-h-[30px] px-2 text-[13px] font-semibold text-[var(--accent-kicker)] hover:underline cursor-pointer"
          >
            {bi('Mở Tổng quan điều hành →', 'Open Executive Overview →')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => openSystemModule('M03_WORK')}
            className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-left space-y-1 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[12.5px] text-[var(--text-muted)]">
              <span>{bi('Tổng Work', 'Total Works')}</span>
              <KanbanSquare className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="text-[24px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
              {snapshot.counts.totalWorks}
            </div>
            <div className="text-[12px] text-[var(--text-secondary)]">
              {snapshot.counts.accepted} ACCEPTED · {snapshot.counts.done} DONE
            </div>
          </button>

          <button
            type="button"
            onClick={() => openSystemModule('M02_DECISIONS')}
            className="p-3.5 border border-[var(--accent-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-left space-y-1 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[12.5px] text-[var(--accent-kicker)]">
              <span>{bi('Chờ Ron (T4)', 'Needs Ron (T4)')}</span>
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="text-[24px] font-bold tabular-nums text-[var(--text-primary)] leading-none">
              {snapshot.counts.needsRon}
            </div>
            <div className="text-[12px] text-[var(--text-secondary)]">
              {bi('Hồ sơ quyết định', 'Pending dossiers')}
            </div>
          </button>

          <button
            type="button"
            onClick={() => openSystemModule('M05_SAFETY_LOCKS')}
            className="p-3.5 border border-[var(--data-coral)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-left space-y-1 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[12.5px] text-[var(--data-coral)]">
              <span>{bi('Lỗ hổng P0', 'P0 Blockers')}</span>
              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="text-[24px] font-bold tabular-nums text-[var(--data-coral)] leading-none">
              {p0Count}
            </div>
            <div className="text-[12px] text-[var(--text-secondary)]">
              Fail-Closed · Q0 Gate
            </div>
          </button>

          <button
            type="button"
            onClick={() => openSystemModule('M06_RUNTIME_OPS')}
            className="p-3.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-left space-y-1 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[12.5px] text-[var(--text-muted)]">
              <span>Pulse :8001</span>
              <Activity className="w-3.5 h-3.5 text-[var(--data-coral)]" aria-hidden="true" />
            </div>
            <div className="text-[20px] font-bold font-mono-tech text-[var(--data-coral)] leading-none pt-1">
              DEGRADED
            </div>
            <div className="text-[12px] text-[var(--text-secondary)]">
              {snapshot.meta.dataMode === 'DEMO' ? bi('Mẫu kiểm định', 'Demo Fixture') : 'Live :8001'}
            </div>
          </button>
        </div>
      </section>
    </article>
  );
};
