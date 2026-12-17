import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  Plus,
  Radio,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useA2AProtocol } from '../state/A2AProtocolContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useI18n } from '../i18n/I18nContext';
import { ReportMasthead } from '../components/editorial/EditorialKit';
import { SfProjectFolder } from '../components/icons/AppleSymbols';
import {
  PROJECT_HUB_CHANGE_EVENT,
  PROJECT_HUB_STORAGE_KEY,
  PROJECT_KANBAN_COLUMNS,
  addProjectTask,
  approveRonTask,
  clearAllProjects,
  createProject,
  deleteProject,
  deserializeProjectHubState,
  importProjectsFromJson,
  loadSampleProject,
  moveProjectTask,
  serializeProjectHubState,
  type LiveProject,
  type ProjectHubState,
  type ProjectPipelineEvent,
  type ProjectPriority,
  type ProjectRiskLevel,
} from '../data/projectHub';
import { resolveProjectServiceBinding, type ServicePingState } from '../data/systemExplorer';
import { UncategorizedInboxCard } from '../components/projects/UncategorizedInboxCard';
import { ProjectAssetsDossierPanel } from '../components/projects/ProjectAssetsDossierPanel';
import type { WorkItem } from '../types/controlCenter';

const LEAD_AGENTS = ['GEMINI_EXEC', 'ANTIGRAVITY_EXEC', 'KILO_EXEC', 'OPENCLAW_EXEC'] as const;
const VERIFIER_AGENTS = ['CODEX_EXEC', 'CLAUDE_VERIFIER', 'HERMES_AUDITOR'] as const;
const SOP_TEMPLATES = ['OW01', 'OW04', 'OW07', 'OW12', 'OW18', 'OW23'] as const;

const SAMPLE_IMPORT_JSON = JSON.stringify(
  {
    code: 'CRM-SYNC',
    name: 'Đồng bộ Đơn hàng & Kho CRM',
    description: 'Dự án vận hành thực tế tích hợp cổng webhook và kiểm định tự động A2A.',
    repoOrPath: 'C:\\Projects\\crm-sync',
    leadAgent: 'GEMINI_EXEC',
    verifierAgent: 'CODEX_EXEC',
    sopTemplate: 'OW04',
    priority: 'P1',
    tasks: [
      { title: 'Chuẩn hóa schema đơn hàng 5-Trụ', priority: 'P1', riskLevel: 'LOW' },
      { title: 'Chuyển đổi khóa bí mật thanh toán Production', priority: 'P0', riskLevel: 'HIGH' },
    ],
  },
  null,
  2
);

function readHubFromStorage(): ProjectHubState {
  try {
    return deserializeProjectHubState(window.localStorage.getItem(PROJECT_HUB_STORAGE_KEY));
  } catch {
    return deserializeProjectHubState(null);
  }
}

function persistHubToStorage(next: ProjectHubState): void {
  try {
    window.localStorage.setItem(PROJECT_HUB_STORAGE_KEY, serializeProjectHubState(next));
    window.dispatchEvent(new CustomEvent(PROJECT_HUB_CHANGE_EVENT));
  } catch {
    // ignore quota errors in restricted sandboxes
  }
}

export const M15ProjectHub: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, navigate, selectEntity } = useControlCenter();
  const { runOrchestratorCommand } = useA2AProtocol();
  const { adapter, config: bridgeConfig, connectionBadge, isWriteBlocked, switchMode, recordActionReceipt } =
    useAiosAdapter();
  const isLiveMode = bridgeConfig.mode === 'LIVE';
  const [writeBlockNotice, setWriteBlockNotice] = useState<string | null>(null);
  const [liveReceiptBanner, setLiveReceiptBanner] = useState<string | null>(null);
  const [isMutatingLive, setIsMutatingLive] = useState(false);

  const [mockHub, setMockHub] = useState<ProjectHubState>(() => readHubFromStorage());
  const [liveProjects, setLiveProjects] = useState<LiveProject[]>([]);
  const [isLoadingLiveProjects, setIsLoadingLiveProjects] = useState(false);
  const [servicePingState, setServicePingState] = useState<
    Record<string, { loading: boolean; status: ServicePingState; latencyMs: number | null }>
  >({});

  const handlePingProjectService = async (projectId: string, serviceId: string) => {
    setServicePingState((prev) => ({
      ...prev,
      [projectId]: {
        loading: true,
        status: prev[projectId]?.status ?? 'PINGING',
        latencyMs: prev[projectId]?.latencyMs ?? null,
      },
    }));
    const env = await adapter.pingService(serviceId);
    if (env.ok && env.data) {
      setServicePingState((prev) => ({
        ...prev,
        [projectId]: {
          loading: false,
          status: env.data!.status,
          latencyMs: env.data!.latency_ms,
        },
      }));
    } else {
      setServicePingState((prev) => ({
        ...prev,
        [projectId]: {
          loading: false,
          status: 'UNKNOWN',
          latencyMs: null,
        },
      }));
    }
  };

  const hub: ProjectHubState = useMemo(
    () => (isLiveMode ? { version: 1, projects: liveProjects } : mockHub),
    [isLiveMode, liveProjects, mockHub]
  );

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    () => readHubFromStorage().projects[0]?.id ?? null
  );

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    if (!createOpen && !importOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCreateOpen(false);
        setImportOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createOpen, importOpen]);

  // Create Project Form
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formRepo, setFormRepo] = useState('');
  const [formLead, setFormLead] = useState<string>('GEMINI_EXEC');
  const [formVerifier, setFormVerifier] = useState<string>('CODEX_EXEC');
  const [formSop, setFormSop] = useState<string>('OW04');
  const [formPriority, setFormPriority] = useState<ProjectPriority>('P1');
  const [formInitTask, setFormInitTask] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Import JSON Form
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  // Quick Add Task Form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<ProjectPriority>('P1');
  const [taskRisk, setTaskRisk] = useState<ProjectRiskLevel>('MEDIUM');
  const [taskError, setTaskError] = useState<string | null>(null);

  // Live A2A Auto-Verify Banner
  const [pipelineNotice, setPipelineNotice] = useState<ProjectPipelineEvent | null>(null);

  const refreshLiveProjects = useCallback(async () => {
    if (!isLiveMode) return;
    setIsLoadingLiveProjects(true);
    try {
      const env = await adapter.listProjects();
      if (env.ok && env.source === 'aios_db' && Array.isArray(env.data)) {
        setLiveProjects(env.data);
        setSelectedProjectId((prev) =>
          env.data!.some((p) => p.id === prev) ? prev : (env.data![0]?.id ?? null)
        );
      } else {
        setLiveProjects([]);
      }
    } finally {
      setIsLoadingLiveProjects(false);
    }
  }, [adapter, isLiveMode]);

  // Hydrate LIVE projects from AIOS.db whenever LIVE mode connects
  useEffect(() => {
    if (isLiveMode && connectionBadge === 'LIVE_AIOS_DB') {
      void refreshLiveProjects();
    } else if (!isLiveMode) {
      const latest = readHubFromStorage();
      setMockHub(latest);
      setSelectedProjectId((prev) =>
        latest.projects.some((p) => p.id === prev) ? prev : (latest.projects[0]?.id ?? null)
      );
    }
  }, [connectionBadge, isLiveMode, refreshLiveProjects]);

  // Sync localStorage only in MOCK mode if another module spawns a project
  useEffect(() => {
    if (isLiveMode) return;
    const sync = () => {
      const latest = readHubFromStorage();
      setMockHub(latest);
      setSelectedProjectId((prev) =>
        latest.projects.some((p) => p.id === prev) ? prev : (latest.projects[0]?.id ?? null)
      );
    };
    window.addEventListener(PROJECT_HUB_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PROJECT_HUB_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [isLiveMode]);

  const commitHub = useCallback((next: ProjectHubState, focusId?: string | null) => {
    setMockHub(next);
    persistHubToStorage(next);
    if (focusId !== undefined) {
      setSelectedProjectId(focusId);
    } else {
      setSelectedProjectId((prev) =>
        next.projects.some((p) => p.id === prev) ? prev : (next.projects[0]?.id ?? null)
      );
    }
  }, []);

  const activeProject: LiveProject | null = useMemo(
    () => hub.projects.find((p) => p.id === selectedProjectId) ?? hub.projects[0] ?? null,
    [hub.projects, selectedProjectId]
  );

  const resetCreateForm = () => {
    setFormCode('');
    setFormName('');
    setFormDesc('');
    setFormRepo('');
    setFormLead('GEMINI_EXEC');
    setFormVerifier('CODEX_EXEC');
    setFormSop('OW04');
    setFormPriority('P1');
    setFormInitTask('');
    setFormError(null);
  };

  const guardWrite = (actionLabel: string): boolean => {
    if (!isWriteBlocked) {
      setWriteBlockNotice(null);
      return true;
    }
    const msg = `READ_ONLY_FALLBACK: Bridge (${bridgeConfig.baseUrl}) đang offline — chặn "${actionLabel}", cấm ghi giả vào AIOS.db.`;
    setWriteBlockNotice(msg);
    return false;
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMutatingLive) return;
    if (!guardWrite('Tạo Dự án Sống')) {
      const blockedEnv = await adapter.actCreateProject({
        code: formCode || 'NEW',
        name: formName || 'Untitled',
      });
      if (blockedEnv.data) recordActionReceipt(blockedEnv.data);
      setFormError(`READ_ONLY_FALLBACK: Bridge offline — không thể ghi dự án mới lên AIOS.db.`);
      return;
    }

    if (!formName.trim()) {
      setFormError('Tên dự án không được để trống.');
      return;
    }

    // LIVE MODE: Strictly await AIOS.db creation & server-assigned ID, then re-read!
    if (isLiveMode) {
      setIsMutatingLive(true);
      try {
        const env = await adapter.actCreateProject({
          code: formCode,
          name: formName,
          description: formDesc,
          repoOrPath: formRepo,
          leadAgent: formLead,
          verifierAgent: formVerifier,
          sopTemplate: formSop,
          priority: formPriority,
          initialTaskTitle: formInitTask,
        });
        if (env.data) recordActionReceipt(env.data);
        if (!env.ok || !env.data?.executed) {
          setFormError(env.error || env.data?.message || 'Bridge từ chối khởi tạo dự án trên AIOS.db.');
          return;
        }
        const assigned = env.data.server_assigned_id;
        setLiveReceiptBanner(
          `[LIVE · ${env.data.verified ? 'VERIFIED' : 'EXECUTED'}] ${env.data.message || `Đã tạo dự án trên AIOS.db${assigned ? ` (${assigned})` : ''}.`}`
        );
        await refreshLiveProjects();
        if (assigned) setSelectedProjectId(assigned);
        resetCreateForm();
        setCreateOpen(false);
      } finally {
        setIsMutatingLive(false);
      }
      return;
    }

    const res = createProject(mockHub, {
      code: formCode,
      name: formName,
      description: formDesc,
      repoOrPath: formRepo,
      leadAgent: formLead,
      verifierAgent: formVerifier,
      sopTemplate: formSop,
      priority: formPriority,
      initialTaskTitle: formInitTask,
    });
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    const mockEnv = await adapter.actCreateProject({
      code: formCode,
      name: formName,
      description: formDesc,
      repoOrPath: formRepo,
      leadAgent: formLead,
      verifierAgent: formVerifier,
      sopTemplate: formSop,
      priority: formPriority,
      initialTaskTitle: formInitTask,
    });
    if (mockEnv.data) recordActionReceipt(mockEnv.data);
    commitHub(res.state, res.project.id);
    resetCreateForm();
    setCreateOpen(false);
  };

  const handleImportJson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardWrite('Nhập Dự án từ JSON')) {
      setImportError('READ_ONLY_FALLBACK: Bridge offline — cấm nhập ghi giả ở chế độ LIVE.');
      return;
    }
    const res = importProjectsFromJson(mockHub, importText);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }

    if (isLiveMode) {
      const imported = res.state.projects[0];
      if (!imported) return;
      setIsMutatingLive(true);
      try {
        const env = await adapter.actCreateProject({
          code: imported.code,
          name: imported.name,
          description: imported.description,
          repoOrPath: imported.repoOrPath,
          leadAgent: imported.leadAgent,
          verifierAgent: imported.verifierAgent,
          sopTemplate: imported.sopTemplate,
          priority: imported.priority,
        });
        if (env.data) recordActionReceipt(env.data);
        if (!env.ok || !env.data?.executed) {
          setImportError(env.error || env.data?.message || 'Bridge từ chối nhập dự án vào AIOS.db.');
          return;
        }
        setLiveReceiptBanner(
          `[LIVE · ${env.data.verified ? 'VERIFIED' : 'EXECUTED'}] Đã nhập dự án ${imported.code} vào AIOS.db.`
        );
        await refreshLiveProjects();
        setImportText('');
        setImportError(null);
        setImportOpen(false);
      } finally {
        setIsMutatingLive(false);
      }
      return;
    }

    commitHub(res.state, res.state.projects[0]?.id ?? null);
    setImportText('');
    setImportError(null);
    setImportOpen(false);
  };

  const handleLoadSample = () => {
    if (isLiveMode || !guardWrite('Nạp Dự án mẫu')) return;
    const next = loadSampleProject(mockHub);
    commitHub(next, next.projects[0]?.id ?? null);
  };

  const handleClearAll = () => {
    if (isLiveMode || !guardWrite('Xóa toàn bộ Dự án')) return;
    const empty = clearAllProjects();
    commitHub(empty, null);
    setPipelineNotice(null);
  };

  const handleDeleteProject = (projectId: string) => {
    if (isLiveMode) {
      setWriteBlockNotice('Ở chế độ LIVE (AIOS.db), việc xóa dự án gốc bị khóa để bảo toàn lịch sử kiểm toán.');
      return;
    }
    if (!guardWrite(`Xóa Dự án ${projectId}`)) return;
    const next = deleteProject(mockHub, projectId);
    commitHub(next);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || isMutatingLive) return;
    if (!guardWrite('Thêm đầu việc Dự án')) {
      const blockedEnv = await adapter.actAddProjectTask(activeProject.id, {
        title: taskTitle || 'Task',
        priority: taskPriority,
        riskLevel: taskRisk,
      });
      if (blockedEnv.data) recordActionReceipt(blockedEnv.data);
      setTaskError('READ_ONLY_FALLBACK: Bridge offline — AIOS.db không thể cấp WRK-ID thật.');
      return;
    }
    if (!taskTitle.trim()) {
      setTaskError('Tiêu đề đầu việc không được để trống.');
      return;
    }

    if (isLiveMode) {
      setIsMutatingLive(true);
      try {
        const env = await adapter.actAddProjectTask(activeProject.id, {
          title: taskTitle.trim(),
          priority: taskPriority,
          riskLevel: taskRisk,
          assigneeAgent: activeProject.leadAgent,
          verifierAgent: activeProject.verifierAgent,
        });
        if (env.data) recordActionReceipt(env.data);
        if (!env.ok || !env.data?.executed) {
          setTaskError(env.error || env.data?.message || 'Bridge từ chối tạo đầu việc trên AIOS.db.');
          return;
        }
        const serverId = env.data.server_assigned_id;
        setLiveReceiptBanner(
          `[LIVE · ${env.data.verified ? 'VERIFIED' : 'EXECUTED'}] ${env.data.message || `AIOS.db đã cấp mã ${serverId || 'WRK'} cho đầu việc mới.`}`
        );
        setTaskTitle('');
        setTaskError(null);
        await refreshLiveProjects();
      } finally {
        setIsMutatingLive(false);
      }
      return;
    }

    const res = addProjectTask(mockHub, activeProject.id, {
      title: taskTitle,
      priority: taskPriority,
      riskLevel: taskRisk,
    });
    if (!res.ok) {
      setTaskError(res.error);
      return;
    }
    const mockEnv = await adapter.actAddProjectTask(activeProject.id, {
      title: taskTitle,
      priority: taskPriority,
      riskLevel: taskRisk,
    });
    if (mockEnv.data) recordActionReceipt(mockEnv.data);
    commitHub(res.state, activeProject.id);
    setTaskTitle('');
    setTaskError(null);
  };

  const handleMoveTask = async (
    projectId: string,
    taskId: string,
    targetColumn: 'BACKLOG' | 'IN_PROGRESS' | 'DONE'
  ) => {
    if (isMutatingLive) return;
    if (!guardWrite(`Chuyển trạng thái ${taskId} → ${targetColumn}`)) {
      const blockedEnv = await adapter.actTransitionProjectTask({
        project_id: projectId,
        task_id: taskId,
        target_column: targetColumn,
      });
      if (blockedEnv.data) recordActionReceipt(blockedEnv.data);
      return;
    }

    if (isLiveMode) {
      setIsMutatingLive(true);
      try {
        const env = await adapter.actTransitionProjectTask({
          project_id: projectId,
          task_id: taskId,
          target_column: targetColumn,
        });
        if (env.data) recordActionReceipt(env.data);
        if (!env.ok || !env.data?.executed) {
          setWriteBlockNotice(env.error || env.data?.message || `Bridge từ chối chuyển trạng thái ${taskId}.`);
          return;
        }
        setLiveReceiptBanner(
          `[LIVE · ${env.data.verified ? 'VERIFIED' : 'EXECUTED'}] ${env.data.message || `Đã chuyển ${taskId} → ${targetColumn} trên AIOS.db.`}`
        );
        await refreshLiveProjects();
      } finally {
        setIsMutatingLive(false);
      }
      return;
    }

    const mockEnv = await adapter.actTransitionProjectTask({
      project_id: projectId,
      task_id: taskId,
      target_column: targetColumn,
    });
    if (mockEnv.data) recordActionReceipt(mockEnv.data);
    const { state: next, pipelineEvent } = moveProjectTask(mockHub, projectId, taskId, targetColumn);
    commitHub(next, projectId);
    if (pipelineEvent) {
      setPipelineNotice(pipelineEvent);
      runOrchestratorCommand(
        `[PRJ:${pipelineEvent.projectCode}] A2A Auto-Verify ${pipelineEvent.workRef} → ${pipelineEvent.verdict}`
      );
    }
  };

  const handleApproveRon = async (projectId: string, taskId: string) => {
    if (isMutatingLive) return;
    if (!guardWrite(`Ron Duyệt T4 (${taskId})`)) {
      const blockedEnv = await adapter.actSovereignApproveTask({
        project_id: projectId,
        task_id: taskId,
        sovereign_confirmed: true,
      });
      if (blockedEnv.data) recordActionReceipt(blockedEnv.data);
      return;
    }

    if (isLiveMode) {
      setIsMutatingLive(true);
      try {
        const env = await adapter.actSovereignApproveTask({
          project_id: projectId,
          task_id: taskId,
          sovereign_confirmed: true,
        });
        if (env.data) recordActionReceipt(env.data);
        if (!env.ok || !env.data?.executed) {
          setWriteBlockNotice(env.error || env.data?.message || `Bridge từ chối phê duyệt T4 cho ${taskId}.`);
          return;
        }
        setLiveReceiptBanner(
          `[LIVE · ${env.data.accepted ? 'ACCEPTED' : env.data.verified ? 'VERIFIED' : 'EXECUTED'}] ${env.data.message || `Đã ghi phê duyệt Ron T4 cho ${taskId} vào AIOS.db.`}`
        );
        await refreshLiveProjects();
      } finally {
        setIsMutatingLive(false);
      }
      return;
    }

    const mockEnv = await adapter.actSovereignApproveTask({
      project_id: projectId,
      task_id: taskId,
      sovereign_confirmed: true,
    });
    if (mockEnv.data) recordActionReceipt(mockEnv.data);
    const next = approveRonTask(mockHub, projectId, taskId);
    commitHub(next, projectId);
    setPipelineNotice(null);
  };

  const totalTasks = hub.projects.reduce((acc, p) => acc + p.tasks.length, 0);
  const ronPendingCount = hub.projects.reduce(
    (acc, p) => acc + p.tasks.filter((tk) => tk.needsRon).length,
    0
  );

  return (
    <div className="space-y-4" data-testid="module-m15-project-hub">
      <ReportMasthead
        title={t('mod.M15_PROJECT_HUB.title')}
        scope={
          hub.projects.length === 0
            ? bi(
                'Sẵn sàng tiếp nhận dự án sống · Gắn đội hình AI & kiểm định tự động A2A.',
                'Empty-ready live project hub · Bind AI squad & automatic A2A verification.'
              )
            : bi(
                `${hub.projects.length} dự án sống · ${totalTasks} đầu việc · ${ronPendingCount} mục chờ Ron T4.`,
                `${hub.projects.length} live projects · ${totalTasks} tasks · ${ronPendingCount} awaiting Ron T4.`
              )
        }
        summaryText={`RONSHO Live Project Hub · Projects: ${hub.projects.length} · Tasks: ${totalTasks} · Ron T4 Pending: ${ronPendingCount}`}
        extraActions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="prj-masthead-create-btn"
              onClick={() => {
                resetCreateForm();
                setCreateOpen(true);
              }}
              className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{bi('Tạo Dự án', 'New Project')}</span>
            </button>
            <button
              type="button"
              data-testid="prj-masthead-import-btn"
              onClick={() => {
                setImportError(null);
                setImportOpen(true);
              }}
              className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{bi('Nhập JSON', 'Import JSON')}</span>
            </button>
            {!isLiveMode && hub.projects.length > 0 && (
              <button
                type="button"
                data-testid="prj-clear-all-btn"
                onClick={handleClearAll}
                title={bi('Xóa toàn bộ dự án để trả về trạng thái trống', 'Clear all projects back to empty state')}
                className="h-7 px-2 rounded-[var(--ui-radius-xs)] border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-[11px] font-semibold text-rose-600 dark:text-rose-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                <span className="hidden sm:inline">{bi('Xóa sạch', 'Clear all')}</span>
              </button>
            )}
          </div>
        }
      />

      {/* LIVE AIOS.DB RECEIPT BANNER */}
      {liveReceiptBanner && (
        <div
          role="status"
          data-testid="m15-live-receipt-banner"
          className="px-3.5 py-2.5 rounded-[var(--ui-radius-xs)] border border-emerald-500/50 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-2 text-[12px] text-emerald-700 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{liveReceiptBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setLiveReceiptBanner(null)}
            aria-label="Đóng biên lai"
            className="h-6 w-6 rounded border border-current/25 inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* TRUTHGUARD READ_ONLY_FALLBACK WRITE GUARD BANNER */}
      {(isWriteBlocked || writeBlockNotice) && (
        <div
          role="alert"
          data-testid="m15-readonly-fallback-banner"
          className="px-3.5 py-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--data-coral)]/60 bg-[var(--data-coral)]/10 flex flex-wrap items-center justify-between gap-2 text-[12px]"
        >
          <div className="flex items-center gap-2 min-w-0 text-[var(--data-coral)]">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span className="font-semibold">
              {writeBlockNotice ??
                `READ_ONLY_FALLBACK: Bridge (${bridgeConfig.baseUrl}) đang offline ở chế độ LIVE — mọi thao tác tạo/sửa dự án bị khóa để cấm ghi giả vào AIOS.db.`}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('M16_SELF_HEALTH')}
              className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--data-coral)]/50 bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              {bi('Kiểm tra Bridge (M16)', 'Inspect Bridge (M16)')}
            </button>
            <button
              type="button"
              onClick={() => {
                switchMode('MOCK');
                setWriteBlockNotice(null);
              }}
              className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11px] font-semibold cursor-pointer"
            >
              {bi('Về MOCK Preview', 'Switch to MOCK')}
            </button>
          </div>
        </div>
      )}

      {isLiveMode && isLoadingLiveProjects && (
        <div className="px-3.5 py-2 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-secondary)]">
          {bi('Đang đồng bộ danh sách dự án sống từ AIOS.db...', 'Syncing live projects from AIOS.db...')}
        </div>
      )}

      {/* LIVE A2A AUTO-VERIFY PIPELINE NOTIFICATION */}
      {pipelineNotice && (
        <div
          role="status"
          data-testid="prj-a2a-pipeline-banner"
          className={`px-3.5 py-2.5 rounded-[var(--ui-radius-xs)] border flex flex-wrap items-center justify-between gap-2 text-[12px] ${
            pipelineNotice.verdict === 'ESCALATED_RISK'
              ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-200'
              : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {pipelineNotice.verdict === 'ESCALATED_RISK' ? (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span className="font-semibold">{pipelineNotice.summaryVi}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('M12_A2A_INSPECTOR', { type: 'WORK', id: pipelineNotice.workRef }, false, 'traffic-log')}
              className="h-6 px-2 rounded border border-current/30 bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              {bi('Soi A2A →', 'Inspect A2A →')}
            </button>
            <button
              type="button"
              onClick={() => setPipelineNotice(null)}
              aria-label="Đóng thông báo"
              className="h-6 w-6 rounded border border-current/25 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* EMPTY-READY STATE (DEFAULT WHEN NO PROJECTS HAVE BEEN ONBOARDED YET) */}
      {hub.projects.length === 0 ? (
        <section
          data-testid="prj-empty-state"
          className="rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 sm:p-10"
        >
          <div className="max-w-[680px] mx-auto text-center space-y-5">
            <div className="w-12 h-12 mx-auto rounded-[var(--ui-radius)] bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/35 text-[var(--accent-primary)] flex items-center justify-center">
              <SfProjectFolder size={24} />
            </div>

            <div className="space-y-2">
              <div className="font-mono-tech text-[10.5px] font-bold uppercase tracking-[0.1em] text-[var(--accent-kicker)]">
                {bi('MIỀN 3 · KHÔNG GIAN DỰ ÁN SỐNG (TRỐNG MẶC ĐỊNH)', 'DOMAIN 3 · LIVE PROJECT HUB (EMPTY BY DEFAULT)')}
              </div>
              <h2 className="font-display text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
                {bi('Sẵn sàng tiếp nhận các dự án thực tế của anh', 'Ready to onboard your live projects')}
              </h2>
              <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                {bi(
                  'Khu vực này được giữ trống có chủ đích để anh đẩy từng dự án sống vào vận hành. Toàn bộ 170 Work nội bộ & 24 SOP của RON-SHO đã được quy hoạch về Miền 1 (System Control).',
                  'This workspace is intentionally kept empty so you can onboard live projects cleanly. System works and 24 SOPs live in Domain 1 (System Control).'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                data-testid="prj-empty-create-btn"
                onClick={() => {
                  resetCreateForm();
                  setCreateOpen(true);
                }}
                className="h-9 px-4 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[13px] font-bold inline-flex items-center gap-2 hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{bi('Tạo Dự án mới', 'Create New Project')}</span>
              </button>

              <button
                type="button"
                data-testid="prj-empty-import-btn"
                onClick={() => {
                  setImportError(null);
                  setImportOpen(true);
                }}
                className="h-9 px-4 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[13px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>{bi('Nhập JSON / Blueprint', 'Import JSON / Blueprint')}</span>
              </button>

              {!isLiveMode && (
                <button
                  type="button"
                  data-testid="prj-load-sample-btn"
                  onClick={handleLoadSample}
                  className="h-9 px-3.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-transparent hover:bg-[var(--bg-hover)] text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>{bi('Nạp 1 Dự án mẫu để thử', 'Load 1 Sample Project')}</span>
                </button>
              )}
            </div>

            {/* 3 Minimal Architectural Readiness Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-5 border-t border-[var(--border-hairline)] text-left">
              <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                <div className="font-mono-tech text-[10px] font-bold text-[var(--accent-kicker)] uppercase">
                  01 · {bi('Kế thừa SOP', 'SOP Binding')}
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  {bi('Gắn khung OW01–OW24', 'Attach OW01–OW24')}
                </div>
                <p className="text-[11.5px] text-[var(--text-muted)] leading-snug">
                  {bi('Mỗi dự án gắn sẵn quy trình chuẩn từ System Control.', 'Every project inherits governance SOPs from System Control.')}
                </p>
              </div>

              <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                <div className="font-mono-tech text-[10px] font-bold text-sky-600 dark:text-sky-400 uppercase">
                  02 · {bi('Điều phối A2A', 'A2A Squad')}
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  {bi('Tự động kiểm định GP-07', 'Auto-Verify GP-07')}
                </div>
                <p className="text-[11.5px] text-[var(--text-muted)] leading-snug">
                  {bi('Chuyển việc sang Hoàn tất → A2A tự kiểm định chéo họ.', 'Moving tasks to Done triggers cross-family A2A verification.')}
                </p>
              </div>

              <div className="p-3.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                <div className="font-mono-tech text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                  03 · {bi('Phễu rủi ro Ron T4', 'Ron T4 Escalation')}
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  {bi('Chỉ báo khi có rủi ro cao', 'Surface High-Risk Only')}
                </div>
                <p className="text-[11.5px] text-[var(--text-muted)] leading-snug">
                  {bi('Việc rủi ro thấp tự chốt; việc rủi ro cao đẩy về Ron ký T4.', 'Low/Med risk auto-passes; High risk escalates for Ron sign-off.')}
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        /* ACTIVE LIVE PORTFOLIO + 5-COLUMN INTERACTIVE KANBAN */
        <div className="space-y-4">
          {/* Project Portfolio Switcher Strip */}
          <section
            aria-label={bi('Danh sách dự án sống', 'Live project portfolio')}
            className="flex items-stretch gap-2.5 overflow-x-auto pb-1"
            data-testid="prj-portfolio-strip"
          >
            {hub.projects.map((prj) => {
              const isSelected = activeProject?.id === prj.id;
              const pendingRon = prj.tasks.filter((tk) => tk.needsRon).length;
              const binding = resolveProjectServiceBinding(prj);
              const ping = servicePingState[prj.id];
              return (
                <div
                  key={prj.id}
                  onClick={() => setSelectedProjectId(prj.id)}
                  data-testid={`prj-card-${prj.code}`}
                  className={`min-w-[250px] max-w-[320px] p-3 rounded-[var(--ui-radius-xs)] border transition-colors cursor-pointer shrink-0 flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'bg-[var(--bg-surface)] border-[var(--accent-primary)] shadow-sm'
                      : 'bg-[var(--bg-surface)]/70 border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono-tech text-[10.5px] font-bold text-[var(--accent-kicker)]">
                          {prj.code}
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[9.5px] font-bold text-[var(--text-muted)]">
                          {prj.sopTemplate}
                        </span>
                        <span className="px-1 py-0.2 rounded font-mono-tech text-[9.5px] font-bold text-[var(--text-secondary)]">
                          {prj.priority}
                        </span>
                        {binding.portLabel && (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-500/12 border border-emerald-500/35 font-mono-tech text-[9.5px] font-bold text-emerald-400">
                            {binding.portLabel}
                          </span>
                        )}
                      </div>
                      <div className="text-[13.5px] font-bold text-[var(--text-primary)] truncate mt-0.5">
                        {prj.name}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(bi(`Xác nhận xóa dự án "${prj.name}"?`, `Confirm deleting project "${prj.name}"?`))) {
                          handleDeleteProject(prj.id);
                        }
                      }}
                      title={bi('Xóa dự án này', 'Delete project')}
                      aria-label={`Xóa dự án ${prj.name}`}
                      className="w-6 h-6 rounded text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 inline-flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {binding.url && (
                    <div
                      className="flex items-center justify-between gap-1.5 pt-1 border-t border-[var(--border-hairline)]/60"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <a
                        href={binding.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono-tech text-[10px] font-semibold text-sky-400 hover:underline truncate"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span>{bi('Mở App', 'Open App')}</span>
                      </a>
                      <div className="flex items-center gap-1 shrink-0">
                        {ping && (
                          <span
                            className={`font-mono-tech text-[9.5px] font-bold ${
                              ping.status === 'ONLINE'
                                ? 'text-emerald-400'
                                : ping.status === 'OFFLINE'
                                  ? 'text-rose-400'
                                  : 'text-amber-300'
                            }`}
                          >
                            {ping.loading
                              ? '...'
                              : ping.latencyMs !== null
                                ? `${ping.latencyMs}ms`
                                : ping.status}
                          </span>
                        )}
                        {binding.serviceId && (
                          <button
                            type="button"
                            data-testid={`prj-ping-${prj.code}`}
                            disabled={ping?.loading}
                            onClick={() => void handlePingProjectService(prj.id, binding.serviceId!)}
                            className="h-5 px-1.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] font-mono-tech text-[9.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Radio className="w-2.5 h-2.5 text-[var(--accent-primary)]" />
                            <span>{bi('Ping sống', 'Ping')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                    <span className="truncate">
                      {prj.leadAgent} → {prj.verifierAgent}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {prj.tasks.length} việc
                      {pendingRon > 0 && (
                        <span className="ml-1 text-rose-500 font-bold">· {pendingRon} T4</span>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Active Project Detail & Quick Add Task Bar */}
          {activeProject && (
            <section className="rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <FolderKanban className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                    <h2 className="text-[15px] font-bold text-[var(--text-primary)] truncate">
                      {activeProject.name}
                    </h2>
                    <span className="font-mono-tech text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                      {activeProject.repoOrPath}
                    </span>
                    {(() => {
                      const activeBinding = resolveProjectServiceBinding(activeProject);
                      const activePing = servicePingState[activeProject.id];
                      if (!activeBinding.url) return null;
                      return (
                        <span className="inline-flex items-center gap-1.5">
                          {activeBinding.portLabel && (
                            <span className="font-mono-tech text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/35 text-emerald-400">
                              {activeBinding.portLabel}
                            </span>
                          )}
                          <a
                            href={activeBinding.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-6 px-2 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-sky-400/60 font-mono-tech text-[10.5px] font-semibold text-sky-400 inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>{bi('Mở App', 'Open App')}</span>
                          </a>
                          {activeBinding.serviceId && (
                            <button
                              type="button"
                              disabled={activePing?.loading}
                              onClick={() =>
                                void handlePingProjectService(activeProject.id, activeBinding.serviceId!)
                              }
                              className="h-6 px-2 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] hover:border-[var(--accent-primary)] font-mono-tech text-[10.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Radio className="w-3 h-3 text-[var(--accent-primary)]" />
                              <span>
                                {activePing?.loading
                                  ? '...'
                                  : activePing?.latencyMs !== null && activePing?.latencyMs !== undefined
                                    ? `${activePing.status} · ${activePing.latencyMs}ms`
                                    : activePing
                                      ? activePing.status
                                      : bi('Ping sống', 'Ping')}
                              </span>
                            </button>
                          )}
                        </span>
                      );
                    })()}
                  </div>
                  {activeProject.description && (
                    <p className="text-[12px] text-[var(--text-secondary)] truncate">
                      {activeProject.description}
                    </p>
                  )}
                </div>

                {/* Inline Add Task Form */}
                <form
                  onSubmit={handleAddTask}
                  data-testid="prj-add-task-form"
                  className="flex flex-wrap items-center gap-1.5 shrink-0"
                >
                  <input
                    type="text"
                    data-testid="prj-task-title-input"
                    value={taskTitle}
                    onChange={(e) => {
                      setTaskTitle(e.target.value);
                      setTaskError(null);
                    }}
                    placeholder={bi('Thêm đầu việc mới...', 'Add new project task...')}
                    className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[12px] text-[var(--text-primary)] w-52 sm:w-64"
                  />
                  <select
                    aria-label="Mức ưu tiên"
                    data-testid="prj-task-priority-select"
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as ProjectPriority)}
                    className="h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11.5px] font-mono-tech text-[var(--text-primary)]"
                  >
                    <option value="P0">P0</option>
                    <option value="P1">P1</option>
                    <option value="P2">P2</option>
                  </select>
                  <select
                    aria-label="Mức rủi ro"
                    data-testid="prj-task-risk-select"
                    value={taskRisk}
                    onChange={(e) => setTaskRisk(e.target.value as ProjectRiskLevel)}
                    className="h-8 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-primary)]"
                  >
                    <option value="LOW">{bi('Rủi ro: Thấp', 'Risk: Low')}</option>
                    <option value="MEDIUM">{bi('Rủi ro: Vừa', 'Risk: Med')}</option>
                    <option value="HIGH">{bi('Rủi ro: CAO (→ T4)', 'Risk: HIGH (→ T4)')}</option>
                  </select>
                  <button
                    type="submit"
                    data-testid="prj-add-task-submit"
                    className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{bi('Thêm việc', 'Add')}</span>
                  </button>
                </form>
              </div>

              {taskError && (
                <div className="px-4 py-1.5 bg-rose-500/10 border-b border-rose-500/30 text-[12px] text-rose-600 dark:text-rose-300">
                  {taskError}
                </div>
              )}

              {/* 5-Column Interactive Kanban */}
              <div
                data-testid="prj-kanban-board"
                className="p-3.5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 bg-[var(--bg-canvas)]/60"
              >
                {PROJECT_KANBAN_COLUMNS.map((col) => {
                  const colTasks = activeProject.tasks.filter((tk) => tk.column === col.id);
                  const colAccent =
                    col.id === 'RON_T4'
                      ? 'text-rose-600 dark:text-rose-400'
                      : col.id === 'A2A_VERIFY'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : col.id === 'IN_PROGRESS'
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-[var(--text-muted)]';

                  return (
                    <div
                      key={col.id}
                      data-testid={`kanban-col-${col.id}`}
                      className="rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col min-h-[260px]"
                    >
                      <div className="px-2.5 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                        <span className={`font-mono-tech text-[10.5px] font-bold uppercase tracking-[0.04em] truncate ${colAccent}`}>
                          {bi(col.labelVi, col.labelEn)}
                        </span>
                        <span className="font-mono-tech text-[10.5px] px-1.5 py-0.2 rounded bg-[var(--bg-canvas)] text-[var(--text-muted)] tabular-nums">
                          {colTasks.length}
                        </span>
                      </div>

                      <div className="p-2 space-y-2 flex-1">
                        {colTasks.length === 0 ? (
                          <div className="py-8 text-center text-[11px] text-[var(--text-muted)] opacity-75">
                            {bi('Chưa có đầu việc', 'No tasks')}
                          </div>
                        ) : (
                          colTasks.map((tk) => (
                            <article
                              key={tk.id}
                              data-testid={`kanban-task-${tk.workRef}`}
                              className="p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2"
                            >
                              <div className="flex items-center justify-between gap-1 font-mono-tech text-[10px]">
                                <span className="font-bold text-[var(--accent-kicker)] truncate">
                                  {tk.workRef}
                                </span>
                                <span
                                  className={`px-1.5 py-0.2 rounded font-bold shrink-0 ${
                                    tk.riskLevel === 'HIGH'
                                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                                      : tk.riskLevel === 'MEDIUM'
                                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  }`}
                                >
                                  {tk.priority} · {tk.riskLevel}
                                </span>
                              </div>

                              <div className="text-[12.5px] font-semibold text-[var(--text-primary)] leading-snug">
                                {tk.title}
                              </div>

                              <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                                {tk.assigneeAgent} → {tk.verifierAgent}
                              </div>

                              {/* State-specific quick actions */}
                              <div className="pt-1.5 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-1.5">
                                {tk.column === 'BACKLOG' && (
                                  <button
                                    type="button"
                                    data-testid={`task-start-${tk.workRef}`}
                                    onClick={() => handleMoveTask(activeProject.id, tk.id, 'IN_PROGRESS')}
                                    className="h-6 px-2 rounded border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-[10.5px] font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <span>{bi('Đang chạy', 'Start')}</span>
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                )}

                                {(tk.column === 'BACKLOG' || tk.column === 'IN_PROGRESS') && (
                                  <button
                                    type="button"
                                    data-testid={`task-done-${tk.workRef}`}
                                    onClick={() => handleMoveTask(activeProject.id, tk.id, 'DONE')}
                                    className="h-6 px-2 rounded border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/22 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>{bi('Xong → A2A', 'Done → A2A')}</span>
                                  </button>
                                )}

                                {tk.column === 'RON_T4' && (
                                  <button
                                    type="button"
                                    data-testid={`task-ron-approve-${tk.workRef}`}
                                    onClick={() => handleApproveRon(activeProject.id, tk.id)}
                                    className="h-6 px-2.5 rounded bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <span>{bi('Ron Duyệt T4', 'Ron Approve T4')}</span>
                                  </button>
                                )}

                                {tk.column === 'A2A_VERIFY' && (
                                  <span className="font-mono-tech text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                    ✓ {tk.a2aVerdict === 'RON_ACCEPTED' ? 'RON_T4_ACCEPTED' : 'GP07_AUTO_VERIFIED'}
                                  </span>
                                )}
                              </div>
                            </article>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* MR-01 ZERO-ORPHAN UNCATEGORIZED INBOX & CROSS-DOMAIN DOSSIER */}
      <div className="mt-5 space-y-4">
        <UncategorizedInboxCard
          works={snapshot.works}
          projects={hub.projects}
          activeProject={activeProject}
          onAssignWorkToActiveProject={activeProject ? (w: WorkItem) => {
            if (!guardWrite(`Gắn ${w.id} vào dự án ${activeProject.code}`)) return;
            const res = addProjectTask(mockHub, activeProject.id, {
              title: `${w.id} · ${w.title}`,
              priority: w.priority,
              riskLevel: w.priority === 'P0' ? 'HIGH' : 'MEDIUM',
            });
            if (res.ok) commitHub(res.state, activeProject.id);
          } : undefined}
          onJumpAiWorkspace={() => navigate('M17_AI_STEWARD')}
          onInspectWork={(sel) => selectEntity(sel, true)}
        />
        <ProjectAssetsDossierPanel
          snapshot={snapshot}
          activeProject={activeProject}
          onJumpAiWorkspace={() => navigate('M17_AI_STEWARD')}
          onJumpLiveTrace={() => navigate('M14_AGENT_LIVE_TRACE')}
          onInspect={(sel) => selectEntity(sel, true)}
        />
      </div>

      {/* CREATE PROJECT MODAL */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={bi('Tạo Dự án sống mới', 'Create New Live Project')}
          data-testid="prj-create-modal"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="w-full max-w-[540px] rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                {bi('Tạo Dự án sống mới', 'Create New Live Project')}
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Đóng"
                className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="p-4 space-y-3 text-[12.5px]">
              {formError && (
                <div
                  data-testid="prj-create-error"
                  className="p-2.5 rounded-[var(--ui-radius-xs)] border border-rose-500/45 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-[12px]"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {bi('Mã Dự án *', 'Project Code *')}
                  </span>
                  <input
                    type="text"
                    data-testid="prj-input-code"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="VD: PAY-V2"
                    className="w-full h-8.5 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {bi('Tên Dự án *', 'Project Name *')}
                  </span>
                  <input
                    type="text"
                    data-testid="prj-input-name"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder={bi('VD: Cổng Thanh toán Thế hệ 2', 'e.g., Payment Gateway v2')}
                    className="w-full h-8.5 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {bi('Mô tả phạm vi', 'Scope Description')}
                </span>
                <input
                  type="text"
                  data-testid="prj-input-desc"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder={bi('Mục tiêu bàn giao, tích hợp API hoặc ràng buộc chính...', 'Deliverables, API integration or constraints...')}
                  className="w-full h-8.5 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {bi('Thư mục / Repo', 'Repo / Path')}
                  </span>
                  <input
                    type="text"
                    value={formRepo}
                    onChange={(e) => setFormRepo(e.target.value)}
                    placeholder="C:\Projects\..."
                    className="w-full h-8.5 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">SOP</span>
                    <select
                      value={formSop}
                      onChange={(e) => setFormSop(e.target.value)}
                      className="w-full h-8.5 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
                    >
                      {SOP_TEMPLATES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {bi('Ưu tiên', 'Priority')}
                    </span>
                    <select
                      value={formPriority}
                      onChange={(e) => setFormPriority(e.target.value as ProjectPriority)}
                      className="w-full h-8.5 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
                    >
                      <option value="P0">P0</option>
                      <option value="P1">P1</option>
                      <option value="P2">P2</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {bi('Tác nhân Lead AI', 'Lead AI Agent')}
                  </span>
                  <select
                    value={formLead}
                    onChange={(e) => setFormLead(e.target.value)}
                    className="w-full h-8.5 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
                  >
                    {LEAD_AGENTS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {bi('Tác nhân Kiểm định chéo (GP-07)', 'Cross-Family Verifier')}
                  </span>
                  <select
                    value={formVerifier}
                    onChange={(e) => setFormVerifier(e.target.value)}
                    className="w-full h-8.5 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
                  >
                    {VERIFIER_AGENTS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {bi('Đầu việc khởi tạo (tùy chọn)', 'Initial Task (optional)')}
                </span>
                <input
                  type="text"
                  data-testid="prj-input-init-task"
                  value={formInitTask}
                  onChange={(e) => setFormInitTask(e.target.value)}
                  placeholder={bi('VD: Khởi tạo hợp đồng API 5-Trụ', 'e.g., Bootstrap 5-Pillar API contract')}
                  className="w-full h-8.5 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
                />
              </label>

              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  {bi('Hủy', 'Cancel')}
                </button>
                <button
                  type="submit"
                  data-testid="prj-create-submit"
                  className="h-8 px-4 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-bold cursor-pointer"
                >
                  {bi('Khởi tạo Dự án', 'Create Project')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IMPORT JSON MODAL */}
      {importOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={bi('Nhập Dự án từ JSON', 'Import Projects from JSON')}
          data-testid="prj-import-modal"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="w-full max-w-[560px] rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                {bi('Nhập Dự án từ JSON / Blueprint', 'Import Projects from JSON / Blueprint')}
              </h3>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                aria-label="Đóng"
                className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleImportJson} className="p-4 space-y-3 text-[12.5px]">
              {importError && (
                <div className="p-2.5 rounded-[var(--ui-radius-xs)] border border-rose-500/45 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-[12px]">
                  {importError}
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-[11.5px] text-[var(--text-secondary)]">
                  {bi('Dán JSON (1 dự án hoặc mảng projects):', 'Paste JSON (single project or array):')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setImportText(SAMPLE_IMPORT_JSON);
                    setImportError(null);
                  }}
                  className="text-[11px] font-semibold text-[var(--accent-kicker)] hover:underline cursor-pointer"
                >
                  {bi('Chèn mẫu JSON', 'Insert JSON example')}
                </button>
              </div>

              <textarea
                rows={10}
                data-testid="prj-import-textarea"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='{ "code": "ERP-01", "name": "...", "tasks": [...] }'
                className="w-full p-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)]"
              />

              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="h-8 px-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  {bi('Hủy', 'Cancel')}
                </button>
                <button
                  type="submit"
                  data-testid="prj-import-submit"
                  className="h-8 px-4 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-bold cursor-pointer"
                >
                  {bi('Nạp Dự án', 'Import')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
