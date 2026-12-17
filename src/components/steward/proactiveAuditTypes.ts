import type { ModuleId } from '../../types/controlCenter';

export type AuditSeverity = 'P0' | 'P1' | 'P2' | 'INFO';

export type AuditCategory =
  | 'UI_LAYOUT'
  | 'DATA_PARITY'
  | 'MOBILE_DEVICE'
  | 'RUNTIME_HEALTH'
  | 'SELF_HEALTH';

export interface ProactiveRemediationAction {
  kind: 'AUTO_EXEC' | 'DISPATCH_BUILDER' | 'NAVIGATE';
  actionId: string;
  labelVi: string;
}

export interface ProactiveAuditFinding {
  id: string;
  severity: AuditSeverity;
  category: AuditCategory;
  titleVi: string;
  detailVi: string;
  expectedVi: string;
  actualVi: string;
  targetModule: ModuleId;
  evidenceRef: string;
  remediation: ProactiveRemediationAction;
}

export interface ProactiveViewportResult {
  name: string;
  width: number;
  height: number;
  passed: boolean;
  overflowPx: number;
  consoleErrors: number;
  pageErrors: number;
  httpErrors: number;
  iframeCount: number;
  smallTouchTargets: number;
  clippedOverviewCards: number;
  iosZoomRiskInputs: number;
  assistantOpen: boolean;
  notes: string[];
}

export interface ProactiveAuditReport {
  ok: boolean;
  schema: 'RONSHO_PROACTIVE_AUDIT_V1';
  auditId: string;
  scope: 'fast' | 'page' | 'full';
  targetModule: string;
  checkedAtUtc: string;
  durationMs: number;
  playwrightExecuted: boolean;
  overallStatus: 'PASS' | 'WARN' | 'ACTION_REQUIRED';
  summary: {
    p0Count: number;
    p1Count: number;
    p2Count: number;
    infoCount: number;
    totalFindings: number;
    servicesOnline: number;
    servicesTotal: number;
    workTotalAll: number | null;
    workActiveValid: number | null;
    workArchivedExcluded: number | null;
    workersActive: number | null;
    workersTotal: number | null;
    utf8Clean: boolean;
  };
  viewports: ProactiveViewportResult[];
  findings: ProactiveAuditFinding[];
}
