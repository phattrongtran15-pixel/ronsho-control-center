/**
 * Pure decoupled Live Project Hub store & A2A Auto-Verify state machine.
 * Intentionally EMPTY BY DEFAULT so the operator starts with a clean slate
 * ready to onboard real live projects, import JSON blueprints, or load a
 * disposable preview project on demand.
 */

export type ProjectTaskColumn = 'BACKLOG' | 'IN_PROGRESS' | 'DONE' | 'A2A_VERIFY' | 'RON_T4';
export type ProjectPriority = 'P0' | 'P1' | 'P2';
export type ProjectRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type ProjectA2AVerdict = 'PENDING' | 'AUTO_VERIFIED' | 'ESCALATED_RISK' | 'RON_ACCEPTED';

export interface ProjectTask {
  id: string;
  workRef: string;
  title: string;
  column: ProjectTaskColumn;
  priority: ProjectPriority;
  riskLevel: ProjectRiskLevel;
  assigneeAgent: string;
  verifierAgent: string;
  a2aVerdict: ProjectA2AVerdict;
  needsRon: boolean;
  updatedAt: string;
}

export interface LiveProject {
  id: string;
  code: string;
  name: string;
  description: string;
  repoOrPath: string;
  servicePort?: string;
  serviceUrl?: string;
  leadAgent: string;
  verifierAgent: string;
  sopTemplate: string;
  priority: ProjectPriority;
  status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
  createdAt: string;
  tasks: ProjectTask[];
}

export interface ProjectHubState {
  version: 1;
  projects: LiveProject[];
}

export interface ProjectCreateInput {
  code: string;
  name: string;
  description?: string;
  repoOrPath?: string;
  servicePort?: string;
  serviceUrl?: string;
  leadAgent?: string;
  verifierAgent?: string;
  sopTemplate?: string;
  priority?: ProjectPriority;
  initialTaskTitle?: string;
}

export interface ProjectTaskCreateInput {
  title: string;
  priority?: ProjectPriority;
  riskLevel?: ProjectRiskLevel;
  assigneeAgent?: string;
  verifierAgent?: string;
}

export interface ProjectPipelineEvent {
  projectId: string;
  projectCode: string;
  taskId: string;
  workRef: string;
  targetColumn: ProjectTaskColumn;
  autoRoutedTo: ProjectTaskColumn;
  verdict: ProjectA2AVerdict;
  summaryVi: string;
}

export const PROJECT_HUB_STORAGE_KEY = 'ronsho_live_project_hub_v1';
export const PROJECT_HUB_CHANGE_EVENT = 'ronsho:project-hub-changed';

export const PROJECT_KANBAN_COLUMNS: readonly {
  id: ProjectTaskColumn;
  labelVi: string;
  labelEn: string;
}[] = [
  { id: 'BACKLOG', labelVi: 'Chờ triển khai', labelEn: 'Backlog' },
  { id: 'IN_PROGRESS', labelVi: 'Đang chạy', labelEn: 'In Progress' },
  { id: 'DONE', labelVi: 'Hoàn tất (Chờ A2A)', labelEn: 'Done (Auto-Verify)' },
  { id: 'A2A_VERIFY', labelVi: 'A2A Đã kiểm định', labelEn: 'A2A Verified' },
  { id: 'RON_T4', labelVi: 'Cần Ron duyệt T4', labelEn: 'Ron T4 Sign-off' },
] as const;

export function createInitialProjectHubState(): ProjectHubState {
  return {
    version: 1,
    projects: [],
  };
}

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeCode(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 18);
}

export function createProject(
  state: ProjectHubState,
  input: ProjectCreateInput
): { ok: true; state: ProjectHubState; project: LiveProject } | { ok: false; error: string } {
  const name = input.name.trim();
  const code = normalizeCode(input.code || name.slice(0, 8));
  if (!name) {
    return { ok: false, error: 'Tên dự án không được để trống.' };
  }
  if (!code) {
    return { ok: false, error: 'Mã dự án (Code) phải chứa chữ cái hoặc số.' };
  }
  if (state.projects.some((p) => p.code.toUpperCase() === code)) {
    return { ok: false, error: `Mã dự án "${code}" đã tồn tại.` };
  }

  const ts = nowIso();
  const leadAgent = (input.leadAgent || 'GEMINI_EXEC').trim();
  const verifierAgent = (input.verifierAgent || 'CODEX_EXEC').trim();
  const id = `PRJ-${code}-${(state.projects.length + 1).toString().padStart(2, '0')}`;

  const tasks: ProjectTask[] = [];
  const initTask = input.initialTaskTitle?.trim();
  if (initTask) {
    tasks.push({
      id: `TSK-${code}-01`,
      workRef: `WRK-${code}-001`,
      title: initTask,
      column: 'BACKLOG',
      priority: input.priority ?? 'P1',
      riskLevel: 'MEDIUM',
      assigneeAgent: leadAgent,
      verifierAgent,
      a2aVerdict: 'PENDING',
      needsRon: false,
      updatedAt: ts,
    });
  }

  const project: LiveProject = {
    id,
    code,
    name,
    description: (input.description || '').trim(),
    repoOrPath: (input.repoOrPath || '').trim() || `workspace://${code.toLowerCase()}`,
    leadAgent,
    verifierAgent,
    sopTemplate: (input.sopTemplate || 'OW01').trim(),
    priority: input.priority ?? 'P1',
    status: 'ACTIVE',
    createdAt: ts,
    servicePort: input.servicePort?.trim() || undefined,
    serviceUrl: input.serviceUrl?.trim() || undefined,
    tasks,
  };

  return {
    ok: true,
    project,
    state: {
      ...state,
      projects: [project, ...state.projects],
    },
  };
}

export function deleteProject(state: ProjectHubState, projectId: string): ProjectHubState {
  return {
    ...state,
    projects: state.projects.filter((p) => p.id !== projectId),
  };
}

export function addProjectTask(
  state: ProjectHubState,
  projectId: string,
  input: ProjectTaskCreateInput
): { ok: true; state: ProjectHubState; task: ProjectTask } | { ok: false; error: string } {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: 'Tiêu đề đầu việc không được để trống.' };
  }
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) {
    return { ok: false, error: 'Không tìm thấy dự án đích.' };
  }

  const nextNum = project.tasks.length + 1;
  const task: ProjectTask = {
    id: `TSK-${project.code}-${String(nextNum).padStart(2, '0')}-${Date.now().toString(36).slice(-3)}`,
    workRef: `WRK-${project.code}-${String(nextNum).padStart(3, '0')}`,
    title,
    column: 'BACKLOG',
    priority: input.priority ?? 'P1',
    riskLevel: input.riskLevel ?? 'MEDIUM',
    assigneeAgent: (input.assigneeAgent || project.leadAgent).trim(),
    verifierAgent: (input.verifierAgent || project.verifierAgent).trim(),
    a2aVerdict: 'PENDING',
    needsRon: false,
    updatedAt: nowIso(),
  };

  return {
    ok: true,
    task,
    state: {
      ...state,
      projects: state.projects.map((p) =>
        p.id === projectId ? { ...p, tasks: [task, ...p.tasks] } : p
      ),
    },
  };
}

/**
 * Transitions a project task across Kanban columns.
 * Automatic A2A Governance Rule:
 * - Moving a task to DONE triggers cross-family A2A Auto-Verify:
 *   - HIGH risk -> auto-escalates to RON_T4 (`needsRon: true`, `ESCALATED_RISK`)
 *   - LOW / MEDIUM risk -> auto-promotes to A2A_VERIFY (`AUTO_VERIFIED`)
 */
export function moveProjectTask(
  state: ProjectHubState,
  projectId: string,
  taskId: string,
  targetColumn: ProjectTaskColumn
): { state: ProjectHubState; pipelineEvent: ProjectPipelineEvent | null } {
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) return { state, pipelineEvent: null };

  const task = project.tasks.find((t) => t.id === taskId);
  if (!task) return { state, pipelineEvent: null };

  let resolvedColumn: ProjectTaskColumn = targetColumn;
  let nextVerdict: ProjectA2AVerdict = task.a2aVerdict;
  let nextNeedsRon = task.needsRon;
  let pipelineEvent: ProjectPipelineEvent | null = null;

  if (targetColumn === 'DONE') {
    if (task.riskLevel === 'HIGH') {
      resolvedColumn = 'RON_T4';
      nextVerdict = 'ESCALATED_RISK';
      nextNeedsRon = true;
      pipelineEvent = {
        projectId: project.id,
        projectCode: project.code,
        taskId: task.id,
        workRef: task.workRef,
        targetColumn,
        autoRoutedTo: 'RON_T4',
        verdict: 'ESCALATED_RISK',
        summaryVi: `A2A Auto-Verify phát hiện rủi ro CAO ở ${task.workRef} → tự đẩy lên Ron T4 phê duyệt.`,
      };
    } else {
      resolvedColumn = 'A2A_VERIFY';
      nextVerdict = 'AUTO_VERIFIED';
      nextNeedsRon = false;
      pipelineEvent = {
        projectId: project.id,
        projectCode: project.code,
        taskId: task.id,
        workRef: task.workRef,
        targetColumn,
        autoRoutedTo: 'A2A_VERIFY',
        verdict: 'AUTO_VERIFIED',
        summaryVi: `A2A Auto-Verify (${task.verifierAgent}) đã nghiệm thu chéo GP-07 cho ${task.workRef}.`,
      };
    }
  } else if (targetColumn === 'RON_T4') {
    nextVerdict = 'ESCALATED_RISK';
    nextNeedsRon = true;
  } else if (targetColumn === 'A2A_VERIFY') {
    nextVerdict = 'AUTO_VERIFIED';
    nextNeedsRon = false;
  } else {
    nextVerdict = 'PENDING';
    nextNeedsRon = false;
  }

  const updatedState: ProjectHubState = {
    ...state,
    projects: state.projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            tasks: p.tasks.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    column: resolvedColumn,
                    a2aVerdict: nextVerdict,
                    needsRon: nextNeedsRon,
                    updatedAt: nowIso(),
                  }
                : t
            ),
          }
        : p
    ),
  };

  return { state: updatedState, pipelineEvent };
}

export function approveRonTask(
  state: ProjectHubState,
  projectId: string,
  taskId: string
): ProjectHubState {
  return {
    ...state,
    projects: state.projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            tasks: p.tasks.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    column: 'A2A_VERIFY',
                    a2aVerdict: 'RON_ACCEPTED',
                    needsRon: false,
                    updatedAt: nowIso(),
                  }
                : t
            ),
          }
        : p
    ),
  };
}

export function importProjectsFromJson(
  state: ProjectHubState,
  jsonText: string
): { ok: true; state: ProjectHubState; importedCount: number } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `JSON không hợp lệ: ${err.message}` : 'JSON không hợp lệ.',
    };
  }

  const rawList: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { projects?: unknown[] }).projects)
      ? (parsed as { projects: unknown[] }).projects
      : parsed && typeof parsed === 'object'
        ? [parsed]
        : [];

  if (rawList.length === 0) {
    return { ok: false, error: 'Không tìm thấy đối tượng dự án nào trong dữ liệu JSON.' };
  }

  let nextState = state;
  let importedCount = 0;

  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    const code = typeof obj.code === 'string' ? obj.code.trim() : name.slice(0, 8);
    if (!name) continue;

    const created = createProject(nextState, {
      code,
      name,
      description: typeof obj.description === 'string' ? obj.description : '',
      repoOrPath: typeof obj.repoOrPath === 'string' ? obj.repoOrPath : '',
      leadAgent: typeof obj.leadAgent === 'string' ? obj.leadAgent : 'GEMINI_EXEC',
      verifierAgent: typeof obj.verifierAgent === 'string' ? obj.verifierAgent : 'CODEX_EXEC',
      sopTemplate: typeof obj.sopTemplate === 'string' ? obj.sopTemplate : 'OW01',
      priority:
        obj.priority === 'P0' || obj.priority === 'P1' || obj.priority === 'P2'
          ? obj.priority
          : 'P1',
    });

    if (!created.ok) continue;
    nextState = created.state;
    importedCount += 1;

    if (Array.isArray(obj.tasks)) {
      for (const rawTask of obj.tasks) {
        if (!rawTask || typeof rawTask !== 'object') continue;
        const tObj = rawTask as Record<string, unknown>;
        if (typeof tObj.title !== 'string' || !tObj.title.trim()) continue;
        const added = addProjectTask(nextState, created.project.id, {
          title: tObj.title,
          priority:
            tObj.priority === 'P0' || tObj.priority === 'P1' || tObj.priority === 'P2'
              ? tObj.priority
              : 'P1',
          riskLevel:
            tObj.riskLevel === 'LOW' || tObj.riskLevel === 'MEDIUM' || tObj.riskLevel === 'HIGH'
              ? tObj.riskLevel
              : 'MEDIUM',
        });
        if (added.ok) {
          nextState = added.state;
        }
      }
    }
  }

  if (importedCount === 0) {
    return {
      ok: false,
      error: 'Không có dự án mới nào được nạp (kiểm tra trường "name" hoặc mã "code" bị trùng).',
    };
  }

  return { ok: true, state: nextState, importedCount };
}

export function loadSampleProject(state: ProjectHubState): ProjectHubState {
  if (state.projects.some((p) => p.code === 'SAMPLE-01')) return state;
  const created = createProject(state, {
    code: 'SAMPLE-01',
    name: 'Dự án Mẫu · Cổng Tích hợp Khách hàng',
    description: 'Dự án mẫu để thử nghiệm luồng kéo thả Kanban → A2A Auto-Verify → Ron T4 (có thể xóa sạch bất cứ lúc nào).',
    repoOrPath: 'C:\\Projects\\sample-client-portal',
    leadAgent: 'GEMINI_EXEC',
    verifierAgent: 'CODEX_EXEC',
    sopTemplate: 'OW04',
    priority: 'P1',
    initialTaskTitle: 'Khởi tạo hợp đồng API 5-Trụ và khóa Pre-Journal',
  });
  if (!created.ok) return state;

  let next = created.state;
  const t2 = addProjectTask(next, created.project.id, {
    title: 'Thay đổi chính sách phân quyền thanh toán (Rủi ro cao → Ron T4)',
    priority: 'P0',
    riskLevel: 'HIGH',
    assigneeAgent: 'ANTIGRAVITY_EXEC',
    verifierAgent: 'CLAUDE_VERIFIER',
  });
  if (t2.ok) next = t2.state;
  return next;
}

export function clearAllProjects(): ProjectHubState {
  return createInitialProjectHubState();
}

export function serializeProjectHubState(state: ProjectHubState): string {
  return JSON.stringify(state);
}

export function deserializeProjectHubState(raw: string | null | undefined): ProjectHubState {
  if (!raw) return createInitialProjectHubState();
  try {
    const parsed = JSON.parse(raw) as Partial<ProjectHubState>;
    if (!parsed || !Array.isArray(parsed.projects)) {
      return createInitialProjectHubState();
    }
    return {
      version: 1,
      projects: parsed.projects.filter(
        (p): p is LiveProject =>
          Boolean(p && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.tasks))
      ),
    };
  } catch {
    return createInitialProjectHubState();
  }
}

export function readStoredProjectCount(): number {
  try {
    if (typeof window === 'undefined') return 0;
    const raw = window.localStorage.getItem(PROJECT_HUB_STORAGE_KEY);
    return deserializeProjectHubState(raw).projects.length;
  } catch {
    return 0;
  }
}
