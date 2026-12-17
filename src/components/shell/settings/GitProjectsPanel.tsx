import React, { useCallback, useEffect, useState } from 'react';
import { FolderGit2 } from 'lucide-react';
import {
  PANEL_BUTTON_CLASS,
  PANEL_INPUT_CLASS,
  PANEL_PRIMARY_BUTTON_CLASS,
  PanelNotice,
  SettingsPanelFrame,
  type PanelTone,
} from './SettingsPanelFrame';
import { isUpstreamDown, workspaceFetch, type BootstrapResponse, type WorkspaceMutationRequest } from './workspaceLocalApi';

type Mode = 'add' | 'clone';

export function GitProjectsPanel() {
  const [data, setData] = useState<BootstrapResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mode, setMode] = useState<Mode>('add');
  const [primary, setPrimary] = useState('');
  const [secondary, setSecondary] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await workspaceFetch<BootstrapResponse>('/api/v1/workspace/bootstrap'));
    } catch (err) {
      setData(null);
      setError(isUpstreamDown(err) ? 'Workspace :8791 chưa chạy — chưa đọc được danh sách dự án.' : String((err as Error).message));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const value = primary.trim();
    if (!value || busy) return;
    const body: WorkspaceMutationRequest =
      mode === 'add'
        ? { action: 'add', repo_path: value, name: secondary.trim() || undefined }
        : { action: 'clone', git_url: value, dest_dir: secondary.trim() || undefined };
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await workspaceFetch('/api/v1/workspace/workspaces', { method: 'POST', body, timeoutMs: mode === 'clone' ? 120000 : 15000 });
      setNotice(mode === 'add' ? 'Đã thêm dự án.' : 'Đã clone dự án.');
      setPrimary('');
      setSecondary('');
      await load();
    } catch (err) {
      setError(String((err as Error).message));
    } finally {
      setBusy(false);
    }
  };

  const list = data?.workspaces ?? [];
  const tone: PanelTone = error ? 'alert' : data ? 'live' : 'idle';
  const label = error ? 'OFFLINE' : data ? `${list.length} REPO` : 'CHECKING';

  return (
    <SettingsPanelFrame
      testId="settings-panel-git"
      title="Dự án Git"
      subtitle="Danh sách repo Workspace đang quản lý; thêm thư mục có sẵn hoặc clone mới."
      icon={<FolderGit2 className="w-4 h-4" />}
      tone={tone}
      statusLabel={label}
      loading={loading}
      onRefresh={() => void load()}
    >
      {error && <PanelNotice text={error} tone="alert" />}
      {notice && <PanelNotice text={notice} tone="live" />}
      {list.length > 0 && (
        <ul className="space-y-1.5 max-h-48 overflow-y-auto" data-testid="settings-panel-git-list">
          {list.map((ws) => (
            <li key={ws.workspace_id} className="px-2.5 py-2 border border-[var(--border-hairline)] text-[12px] min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)] truncate">{ws.name}</span>
                <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] shrink-0">
                  {ws.is_git ? ws.default_branch || 'git' : 'no-git'} · {ws.branches?.length ?? 0} nhánh
                </span>
              </div>
              <p className="font-mono-tech text-[10.5px] text-[var(--text-secondary)] truncate">{ws.repo_path}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-1.5" role="tablist" aria-label="Chế độ thêm dự án">
        {(['add', 'clone'] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={mode === m ? PANEL_PRIMARY_BUTTON_CLASS : PANEL_BUTTON_CLASS}
          >
            {m === 'add' ? 'Thêm thư mục' : 'Clone Git'}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <input
          type="text"
          value={primary}
          onChange={(e) => setPrimary(e.target.value)}
          placeholder={mode === 'add' ? 'Đường dẫn thư mục repo' : 'https://github.com/owner/repo.git'}
          aria-label={mode === 'add' ? 'Đường dẫn repo' : 'Git URL'}
          className={PANEL_INPUT_CLASS}
        />
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={secondary}
            onChange={(e) => setSecondary(e.target.value)}
            placeholder={mode === 'add' ? 'Tên hiển thị (tùy chọn)' : 'Thư mục đích (tùy chọn)'}
            aria-label={mode === 'add' ? 'Tên hiển thị' : 'Thư mục đích'}
            className={PANEL_INPUT_CLASS}
          />
          <button type="button" onClick={() => void submit()} disabled={busy || !primary.trim() || !data} className={PANEL_PRIMARY_BUTTON_CLASS}>
            {busy ? 'Đang chạy…' : mode === 'add' ? 'Thêm' : 'Clone'}
          </button>
        </div>
      </div>
    </SettingsPanelFrame>
  );
}
