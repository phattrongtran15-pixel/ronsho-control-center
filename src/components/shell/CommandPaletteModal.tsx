import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { searchSnapshot } from '../../data/adapter';
import { MODULE_CATALOG, useControlCenter } from '../../state/ControlCenterContext';

export const CommandPaletteModal: React.FC = () => {
  const { snapshot, commandPaletteOpen, setCommandPaletteOpen, navigate } = useControlCenter();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [commandPaletteOpen]);

  const entityResults = useMemo(() => searchSnapshot(snapshot, query), [snapshot, query]);

  const matchingModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MODULE_CATALOG;
    return MODULE_CATALOG.filter((m) => `${m.code} ${m.label} ${m.shortLabel} ${m.description}`.toLowerCase().includes(q));
  }, [query]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette và Tìm kiếm toàn cục"
      className="no-print fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4"
    >
      <div
        className="fixed inset-0 bg-black/65"
        onClick={() => setCommandPaletteOpen(false)}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl overflow-hidden">
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 h-14 border-b border-[var(--border-hairline)]">
          <Search className="w-4 h-4 text-[var(--accent-orange)] shrink-0" aria-hidden="true" />
          <label htmlFor="global-command-search" className="sr-only">
            Tìm kiếm Work ID, Decision, Session, Block, Gap, Asset, Workflow hoặc Module
          </label>
          <input
            ref={inputRef}
            id="global-command-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nhập Work ID, B01–B10, GAP01–08, OW01–24, Hub asset hoặc tên phân khu..."
            className="flex-1 bg-transparent text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            aria-label="Đóng Command Palette"
            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[65vh] overflow-y-auto divide-y divide-[var(--border-hairline)]">
          {/* Entities */}
          <div className="p-3">
            <div className="px-2 pb-2 font-mono-tech text-[11px] text-[var(--text-muted)]">
              ĐỐI TƯỢNG HỆ THỐNG ({entityResults.length})
            </div>
            {entityResults.length === 0 ? (
              <p className="px-2 py-4 text-[13px] text-[var(--text-secondary)]">
                Không tìm thấy đối tượng khớp với “{query}”.
              </p>
            ) : (
              <div className="space-y-0.5">
                {entityResults.map((item) => (
                  <button
                    key={`${item.type}-${item.id}`}
                    type="button"
                    onClick={() => {
                      navigate(item.moduleId, { type: item.type, id: item.id }, true);
                      setCommandPaletteOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-[var(--text-primary)] truncate">
                        {item.title}
                      </div>
                      <div className="font-mono-tech text-[12px] text-[var(--text-secondary)] truncate">
                        {item.type} · {item.subtitle}
                      </div>
                    </div>
                    <span className="font-mono-tech text-[12px] text-[var(--accent-orange)] shrink-0">
                      {item.badge}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Module Jump */}
          <div className="p-3">
            <div className="px-2 pb-2 font-mono-tech text-[11px] text-[var(--text-muted)]">
              CHUYỂN NHANH PHÂN KHU ({matchingModules.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {matchingModules.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    navigate(m.id);
                    setCommandPaletteOpen(false);
                  }}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-left text-[13px] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] transition-colors"
                >
                  <span className="truncate">
                    <span className="font-mono-tech text-[12px] text-[var(--accent-orange)] mr-1.5">{m.code}</span>
                    {m.shortLabel}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
