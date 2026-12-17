import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality } from '@google/genai';
import { requireAuth, type AuthenticatedRequest } from './src/middleware/auth.ts';
import {
  deleteAiAnalysisByUid,
  listAiAnalysesByUid,
  saveAiAnalysis,
} from './src/db/repository.ts';
import { pool } from './src/db/index.ts';
import {
  AIOS_PROXY_ALLOWED_METHODS,
  isLocalBridgeOrigin,
  resolveValidatedBridgeRootEndpoint,
  resolveValidatedProxyTarget,
} from './src/adapters/aiosProxyUtils.ts';
import {
  FREE_PROVIDERS_BRIDGE_PATH,
  FREE_PROVIDERS_PROXY_PATH,
  parseFreeProvidersStatusPayload,
} from './src/data/freeProvidersStatus.ts';
import { StewardCliAuthManager } from './src/adapters/stewardCliAuth.ts';
import { registerChatTruthRoutes } from './src/server/chatTruthRoutes.ts';
import { registerCanaryRoutes } from './src/server/canaryRoutes.ts';
import { registerAutomationControlRoutes } from './src/server/automationControlRoutes.ts';
import { registerBinGuardianRoutes } from './server/routes/binGuardianRoutes.ts';
import { registerFunnelAccessGate } from './src/server/funnelAccessGate.ts';
import { registerWorkspaceProxyRoutes } from './src/server/workspaceProxyRoutes.ts';
import { registerProactiveAuditRoutes } from './src/server/proactiveAuditRoutes.ts';
import {
  createDefaultAiPlatformConfig,
  isValidCredentialRef,
  resolveModelRoute,
  sanitizePlatformConfigForStorage,
  validateProviderBaseUrl,
  type AiModelRecord,
  type AiPlatformActivityEntry,
  type AiPlatformConfigState,
  type AiProviderRecord,
  type AiUsageRecord,
  type ModelSelectionProfile,
} from './src/data/aiPlatform.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const USER_AGENT_HEADERS = { 'User-Agent': 'aistudio-build' };

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return key;
}

function getDefaultAi(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getApiKey(),
    httpOptions: { headers: USER_AGENT_HEADERS },
  });
}

function getBetaAi(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getApiKey(),
    apiVersion: 'v1beta',
    httpOptions: { headers: USER_AGENT_HEADERS },
  });
}

function formatErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}

class UpstreamHttpError extends Error {
  readonly httpStatus: number;

  constructor(httpStatus: number, message: string) {
    super(message);
    this.name = 'UpstreamHttpError';
    this.httpStatus = httpStatus;
  }
}

function extractUpstreamErrorDetail(rawBody: string, status: number, providerName: string): string {
  const trimmed = rawBody.trim();
  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { message?: string; status?: string; code?: number } | string;
        detail?: string;
        message?: string;
      };
      const nestedMsg =
        typeof parsed.error === 'object' && parsed.error !== null
          ? parsed.error.message
          : typeof parsed.error === 'string'
            ? parsed.error
            : undefined;
      const detail = (nestedMsg || parsed.detail || parsed.message || '').trim();
      if (detail) {
        return `${providerName} trả HTTP ${status}: ${detail.slice(0, 260)}`;
      }
    } catch {
      return `${providerName} trả HTTP ${status}: ${trimmed.slice(0, 220)}`;
    }
  }
  return `${providerName} trả HTTP ${status}`;
}

function classifyStewardHttpError(err: unknown): { status: number; message: string } {
  const rawMsg = formatErrorMessage(err);
  const explicitStatus =
    err instanceof UpstreamHttpError
      ? err.httpStatus
      : typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : null;

  const upper = rawMsg.toUpperCase();
  if (
    explicitStatus === 503 ||
    upper.includes('503') ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('OVERLOADED')
  ) {
    return {
      status: 503,
      message: 'Mô hình AI đang tạm thời quá tải hoặc không sẵn sàng (503 UNAVAILABLE). Vui lòng thử lại sau vài giây hoặc chuyển sang nhà cung cấp / model khác trong thanh Tùy chọn.',
    };
  }
  if (
    explicitStatus === 429 ||
    upper.includes('429') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('RATE LIMIT') ||
    upper.includes('TOO MANY REQUESTS')
  ) {
    return {
      status: 429,
      message: 'Đã chạm giới hạn tần suất của nhà cung cấp AI (429 Rate Limit). Vui lòng chờ giây lát hoặc chuyển sang nhà cung cấp / model khác trong thanh Tùy chọn.',
    };
  }
  if (explicitStatus && explicitStatus >= 400 && explicitStatus < 500) {
    return { status: explicitStatus, message: rawMsg };
  }
  return { status: 500, message: rawMsg };
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function extractResearchSnapshot(interaction: Record<string, unknown>) {
  const status = String(interaction.status ?? 'in_progress');
  const rawSteps = Array.isArray(interaction.steps) ? interaction.steps : [];
  const rawOutputs = Array.isArray(interaction.outputs) ? interaction.outputs : [];

  const progressSteps: Array<{
    kind: 'thought' | 'search' | 'output' | 'step';
    summary: string;
  }> = [];

  const textParts: string[] = [];

  for (const step of rawSteps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as Record<string, unknown>;
    const stepType = String(s.type ?? '');

    if (stepType === 'thought' && Array.isArray(s.summary)) {
      const thoughtText = s.summary
        .map((item) => (item && typeof item === 'object' ? String((item as Record<string, unknown>).text ?? '') : ''))
        .filter(Boolean)
        .join(' ');
      if (thoughtText) {
        progressSteps.push({ kind: 'thought', summary: thoughtText });
      }
    } else if (stepType === 'google_search_call' || stepType === 'tool_call') {
      const args = (s.arguments ?? s.args ?? {}) as Record<string, unknown>;
      const queries = Array.isArray(args.queries)
        ? args.queries.map(String).join('; ')
        : typeof args.query === 'string'
          ? args.query
          : JSON.stringify(args).slice(0, 140);
      progressSteps.push({ kind: 'search', summary: queries || 'Web search' });
    } else if (stepType === 'model_output' && Array.isArray(s.content)) {
      for (const block of s.content) {
        if (block && typeof block === 'object' && typeof (block as Record<string, unknown>).text === 'string') {
          const text = String((block as Record<string, unknown>).text).trim();
          if (text) textParts.push(text);
        }
      }
    }
  }

  for (const out of rawOutputs) {
    if (out && typeof out === 'object') {
      const o = out as Record<string, unknown>;
      if (typeof o.text === 'string' && o.text.trim()) {
        if (!textParts.includes(o.text.trim())) {
          textParts.push(o.text.trim());
        }
      }
    }
  }

  return {
    id: String(interaction.id ?? ''),
    status,
    progressSteps,
    reportText: textParts.join('\n\n'),
  };
}

const ALLOWED_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));
  app.use(express.urlencoded({ extended: false }));
  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });
  registerFunnelAccessGate(app);
  // Wave 4 Stage 1: forward /api/v1/workspace/* (JSON + SSE) to Workspace :8791 + loopback-only Ollama probe
  registerWorkspaceProxyRoutes(app);

  // =========================================================================
  // 1. DECISIONS API (gemini-decision-1 — zero output tokens)
  // =========================================================================
  app.post('/api/ai/decide', async (req, res) => {
    try {
      const {
        input,
        noulInstructions,
        choiceInstructions,
        choiceCriteria,
        scoreInstructions,
        scoreCriteria,
      } = req.body ?? {};

      if (typeof input !== 'string' || !input.trim()) {
        res.status(400).json({ error: 'Input dossier text is required.' });
        return;
      }

      const betaAi = getBetaAi();
      const resolvedChoiceCriteria: Record<string, string> =
        choiceCriteria && typeof choiceCriteria === 'object' && Object.keys(choiceCriteria).length >= 2
          ? choiceCriteria
          : {
              ESCALATE_SOVEREIGN_T4: 'Requires immediate T4 human sovereign sign-off or governance rule arbitration.',
              ROUTE_RUNTIME_OPS: 'Operational port degradation, tool drift, or service runtime incident for M06 Ops.',
              ROUTE_SAFETY_LOCKS: 'File lock contention, fencing token violation, or B03 policy firewall issue for M05.',
              ROUTE_VERIFICATION_GP07: 'Requires independent cross-family verification pass in M07 before acceptance.',
            };

      const resolvedScoreCriteria: string[] =
        Array.isArray(scoreCriteria) && scoreCriteria.length >= 2
          ? scoreCriteria.map(String)
          : [
              '0 - Informational observation with zero impact on gates or production safety.',
              '1 - Low operational friction; routine tracking without blocking release.',
              '2 - Moderate governance or workflow drift requiring scheduled remediation.',
              '3 - High priority incident or unresolved verification gap blocking readiness.',
              '4 - Critical P0 constitutional conflict or fail-closed production blocker.',
            ];

      const decisionResponse = await betaAi.decisions.create({
        model: 'gemini-decision-1',
        input: input.trim(),
        questions: {
          requires_t4_escalation: {
            type: 'noul',
            instructions:
              typeof noulInstructions === 'string' && noulInstructions.trim()
                ? noulInstructions.trim()
                : 'Determine whether this RON-SHO operational dossier requires immediate T4 human sovereign escalation before execution can proceed.',
            criteria: {
              true_description: 'Blocks a governance gate (Q0/E2E), involves P0 conflict, or requires human T4 sign-off.',
              false_description: 'Can be handled routinely without blocking sovereign gates.',
            },
          },
          routing_queue: {
            type: 'choice',
            instructions:
              typeof choiceInstructions === 'string' && choiceInstructions.trim()
                ? choiceInstructions.trim()
                : 'Select the single best RON-SHO control module queue to route this dossier.',
            criteria: resolvedChoiceCriteria,
          },
          severity_score: {
            type: 'score',
            instructions:
              typeof scoreInstructions === 'string' && scoreInstructions.trim()
                ? scoreInstructions.trim()
                : 'Score the operational and governance severity of this dossier from 0 (informational) to 4 (critical P0 blocker).',
            criteria: resolvedScoreCriteria,
          },
        },
      });

      res.json({
        model: 'gemini-decision-1',
        answers: decisionResponse.answers ?? {},
        usage: decisionResponse.usage ?? null,
      });
    } catch (err) {
      res.status(500).json({ error: formatErrorMessage(err) });
    }
  });

  // =========================================================================
  // 2. GOOGLE SEARCH GROUNDING (gemini-4-hydrogen + googleSearch)
  // =========================================================================
  app.post('/api/ai/search', async (req, res) => {
    try {
      const { query, context } = req.body ?? {};
      if (typeof query !== 'string' || !query.trim()) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }

      const ai = getDefaultAi();
      const prompt =
        typeof context === 'string' && context.trim()
          ? `Context:\n${context.trim()}\n\nOperator Question:\n${query.trim()}\n\nProvide a concise, factual answer grounded in current Google Search results.`
          : query.trim();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const candidate = response.candidates?.[0];
      const groundingMeta = candidate?.groundingMetadata as
        | {
            webSearchQueries?: string[];
            groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
          }
        | undefined;

      const seen = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];
      for (const chunk of groundingMeta?.groundingChunks ?? []) {
        const uri = chunk?.web?.uri;
        if (uri && !seen.has(uri)) {
          seen.add(uri);
          sources.push({
            title: chunk.web?.title || uri,
            uri,
          });
        }
      }

      res.json({
        model: 'gemini-4-hydrogen',
        text: response.text ?? '',
        webSearchQueries: groundingMeta?.webSearchQueries ?? [],
        sources,
      });
    } catch (err) {
      res.status(500).json({ error: formatErrorMessage(err) });
    }
  });

  // =========================================================================
  // 3. DOCUMENT & FILE ANALYSIS (gemini-4-hydrogen)
  // =========================================================================
  app.post('/api/ai/analyze-doc', async (req, res) => {
    try {
      const { fileName, mimeType, dataBase64, question } = req.body ?? {};
      if (typeof dataBase64 !== 'string' || !dataBase64.trim()) {
        res.status(400).json({ error: 'Uploaded file payload is required.' });
        return;
      }
      const normalizedMime = typeof mimeType === 'string' && mimeType.trim() ? mimeType.trim() : 'application/pdf';
      if (!ALLOWED_DOC_MIME_TYPES.has(normalizedMime)) {
        res.status(400).json({
          error: `Unsupported file MIME type: ${normalizedMime}. Supported: PDF, DOCX, XLSX, PPTX, TXT, MD, CSV, JSON.`,
        });
        return;
      }

      const ai = getDefaultAi();
      const userPrompt =
        typeof question === 'string' && question.trim()
          ? question.trim()
          : 'Summarize the key points, extract structured data (tables, metrics, dates, entities, risks), and highlight any compliance or operational actions found in this document.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: normalizedMime,
                  data: dataBase64,
                },
              },
              {
                text: `File name: ${typeof fileName === 'string' ? fileName : 'document'}\n\nTask: ${userPrompt}\n\nFormat your response cleanly with:\n1. Executive Summary\n2. Extracted Structured Facts & Metrics\n3. Answer / Operational Recommendations`,
              },
            ],
          },
        ],
      });

      res.json({
        model: 'gemini-4-hydrogen',
        fileName: typeof fileName === 'string' ? fileName : 'document',
        mimeType: normalizedMime,
        analysis: response.text ?? '',
      });
    } catch (err) {
      res.status(500).json({ error: formatErrorMessage(err) });
    }
  });

  // =========================================================================
  // 4. MULTIMODAL SEMANTIC SEARCH & MATCH (gemini-embedding-2)
  // =========================================================================
  app.post('/api/ai/semantic-match', async (req, res) => {
    try {
      const { queryText, queryMedia, candidates, topK = 8 } = req.body ?? {};

      const hasQueryText = typeof queryText === 'string' && queryText.trim().length > 0;
      const hasQueryMedia =
        queryMedia &&
        typeof queryMedia === 'object' &&
        typeof queryMedia.dataBase64 === 'string' &&
        typeof queryMedia.mimeType === 'string';

      if (!hasQueryText && !hasQueryMedia) {
        res.status(400).json({ error: 'Provide either a text query or an image/audio file to match.' });
        return;
      }

      if (!Array.isArray(candidates) || candidates.length === 0) {
        res.status(400).json({ error: 'Candidate items list is required.' });
        return;
      }

      const boundedCandidates = candidates.slice(0, 40) as Array<{
        id: string;
        type: string;
        title: string;
        text: string;
      }>;

      const ai = getDefaultAi();

      const queryParts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (hasQueryMedia) {
        queryParts.push({
          inlineData: {
            mimeType: String(queryMedia.mimeType),
            data: String(queryMedia.dataBase64),
          },
        });
      }
      if (hasQueryText) {
        queryParts.push({ text: String(queryText).trim() });
      }

      const queryEmbedRes = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: [{ role: 'user', parts: queryParts }],
      });

      const queryVector = queryEmbedRes.embeddings?.[0]?.values ?? [];
      if (queryVector.length === 0) {
        throw new Error('Failed to compute query embedding vector.');
      }

      const candidateEmbedRes = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: boundedCandidates.map((c) => `${c.id} [${c.type}] ${c.title}: ${c.text}`),
      });

      const candidateVectors = candidateEmbedRes.embeddings ?? [];
      const ranked = boundedCandidates
        .map((item, idx) => {
          const vec = candidateVectors[idx]?.values ?? [];
          const similarity = cosineSimilarity(queryVector, vec);
          return {
            ...item,
            similarity: Number(similarity.toFixed(4)),
            similarityPct: Math.max(0, Math.min(100, Math.round(similarity * 100))),
          };
        })
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, Math.max(1, Math.min(20, Number(topK) || 8)));

      res.json({
        model: 'gemini-embedding-2',
        dimensions: queryVector.length,
        matches: ranked,
      });
    } catch (err) {
      res.status(500).json({ error: formatErrorMessage(err) });
    }
  });

  // =========================================================================
  // 5. DEEP RESEARCH AGENT (deep-research-preview-04-2026)
  // =========================================================================
  app.post('/api/ai/deep-research', async (req, res) => {
    try {
      const { prompt } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Research prompt is required.' });
        return;
      }

      const ai = getDefaultAi();
      const interaction = await ai.interactions.create({
        input: prompt.trim(),
        agent: 'deep-research-preview-04-2026',
        background: true,
        agent_config: {
          type: 'deep-research',
          thinking_summaries: 'auto',
        },
      });

      res.json(extractResearchSnapshot(interaction as unknown as Record<string, unknown>));
    } catch (err) {
      res.status(500).json({ error: formatErrorMessage(err) });
    }
  });

  app.get('/api/ai/deep-research/:id', async (req, res) => {
    try {
      const { id } = req.params;
      if (!id) {
        res.status(400).json({ error: 'Interaction ID is required.' });
        return;
      }

      const ai = getDefaultAi();
      const interaction = await ai.interactions.get(id);
      res.json(extractResearchSnapshot(interaction as unknown as Record<string, unknown>));
    } catch (err) {
      res.status(500).json({ error: formatErrorMessage(err) });
    }
  });

  // =========================================================================
  // 6. GENIE 4 PLAYABLE WORLDS SESSION MINTING (models/genie-4)
  // =========================================================================
  app.post('/api/ai/genie/session', async (_req, res) => {
    try {
      const betaAi = getBetaAi();
      const interaction = (await betaAi.interactions.create({
        model: 'models/genie-4',
        api_version: 'v1beta',
      } as Parameters<typeof betaAi.interactions.create>[0])) as { id?: string };

      if (!interaction.id) {
        throw new Error('Genie 4 interaction did not return an interaction ID.');
      }

      const tokenRes = await betaAi.interactions.authTokens.create(interaction.id, {
        api_version: 'v1beta',
      });

      const authToken = tokenRes.auth_token;
      if (!authToken) {
        throw new Error('Genie 4 auth token creation returned an empty token.');
      }

      res.json({
        model: 'models/genie-4',
        interactionId: interaction.id,
        authToken,
        expiresAt: tokenRes.expires_at ?? null,
      });
    } catch (err) {
      res.status(500).json({ error: formatErrorMessage(err) });
    }
  });

  // =========================================================================
  // 7. AUTHENTICATED CLOUD SQL PERSISTENCE ROUTES (PostgreSQL + Drizzle)
  // =========================================================================
  app.get('/api/records', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const rows = await listAiAnalysesByUid(req.user.uid);
      res.json({ records: rows });
    } catch {
      res.status(500).json({ error: 'Unable to load saved operator records.' });
    }
  });

  app.post('/api/records', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { featureType, title, inputSummary, resultJson } = req.body ?? {};
      if (
        typeof featureType !== 'string' ||
        typeof title !== 'string' ||
        typeof inputSummary !== 'string' ||
        typeof resultJson !== 'string'
      ) {
        res.status(400).json({ error: 'featureType, title, inputSummary, and resultJson are required.' });
        return;
      }

      const saved = await saveAiAnalysis({
        uid: req.user.uid,
        email: req.user.email,
        displayName: req.user.displayName,
        featureType: featureType.slice(0, 64),
        title: title.slice(0, 240),
        inputSummary: inputSummary.slice(0, 1000),
        resultJson: resultJson.slice(0, 120000),
      });

      res.status(201).json({ record: saved });
    } catch {
      res.status(500).json({ error: 'Unable to save operator record.' });
    }
  });

  app.delete('/api/records/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid record ID.' });
        return;
      }
      const deleted = await deleteAiAnalysisByUid(req.user.uid, id);
      res.json({ deleted });
    } catch {
      res.status(500).json({ error: 'Unable to delete saved record.' });
    }
  });

  // =========================================================================
  // 7B-0. READ-ONLY SYSTEM ARCHITECTURE GRAPH & ASSET INVENTORY (GĐ 3)
  // Strictly reads local SSOT JSON files (docs/core_blocks_dependency_graph.json,
  // governance/MASTER_ASSET_REGISTRY.json, governance/AI_INVENTORY.json, and
  // capabilities/skills directory). Zero SQLite access, zero writes (CB-03/GP-04).
  // =========================================================================
  const SYSTEM_AIOS_ROOT = path.resolve(__dirname, '..', '..');

  const safeReadJsonFile = (relPath: string): Record<string, any> | null => {
    try {
      const fullPath = path.join(SYSTEM_AIOS_ROOT, relPath);
      if (!fs.existsSync(fullPath)) return null;
      return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as Record<string, any>;
    } catch {
      return null;
    }
  };

  const listPhysicalSkills = (): Array<{ name: string; hasSkillMd: boolean; path: string }> => {
    try {
      const skillsDir = path.join(SYSTEM_AIOS_ROOT, 'capabilities', 'skills');
      if (!fs.existsSync(skillsDir)) return [];
      return fs
        .readdirSync(skillsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith('.') && d.name !== '__pycache__')
        .map((d) => ({
          name: d.name,
          hasSkillMd: fs.existsSync(path.join(skillsDir, d.name, 'SKILL.md')),
          path: `capabilities/skills/${d.name}`,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      return [];
    }
  };

  const countProductDirs = (): number => {
    try {
      const productsDir = path.join(SYSTEM_AIOS_ROOT, 'products');
      if (!fs.existsSync(productsDir)) return 0;
      return fs
        .readdirSync(productsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith('.')).length;
    } catch {
      return 0;
    }
  };

  app.get('/api/system/architecture-graph', (_req, res) => {
    const dep = safeReadJsonFile(path.join('docs', 'core_blocks_dependency_graph.json'));
    const mar = safeReadJsonFile(path.join('governance', 'MASTER_ASSET_REGISTRY.json'));
    const aiInv = safeReadJsonFile(path.join('governance', 'AI_INVENTORY.json'));
    const skills = listPhysicalSkills();
    const nodes = (dep?.nodes && typeof dep.nodes === 'object' ? dep.nodes : {}) as Record<
      string,
      { group?: string; label?: string; canonical_dir?: string; py_files?: number }
    >;
    const coreEntries = Object.entries(nodes).filter(([k]) => /^B\d{2}$/.test(k));
    const corePyFiles = coreEntries.reduce((acc, [, v]) => acc + Number(v?.py_files ?? 0), 0);
    const aiSurfaces = Array.isArray(aiInv?.ai_client_surfaces) ? aiInv.ai_client_surfaces.length : 0;

    res.json({
      ok: Boolean(dep),
      generated_utc: String(dep?.generated_utc ?? new Date().toISOString()),
      architecture_formula: String(dep?.architecture_formula ?? '3-2-4+1'),
      source_of_truth: String(dep?.source_of_truth ?? 'docs/core_blocks_dependency_graph.json'),
      nodes,
      ast_edges: Array.isArray(dep?.ast_edges) ? dep.ast_edges : [],
      sop_edges: Array.isArray(dep?.sop_edges) ? dep.sop_edges : [],
      core_block_mutual_cycles: Array.isArray(dep?.core_block_mutual_cycles)
        ? dep.core_block_mutual_cycles
        : [],
      live_inventory: {
        core_modules: coreEntries.length || 10,
        core_py_files: corePyFiles,
        skills_ssot: Number(mar?.skills_ssot_check?.ssot_count ?? skills.length),
        master_cards_total: Number(mar?.total_cards ?? 0),
        master_cards_valid: Number(mar?.valid_cards ?? 0),
        ai_surfaces: aiSurfaces,
        products_count: countProductDirs(),
      },
    });
  });

  app.get('/api/system/asset-inventory', (_req, res) => {
    const mar = safeReadJsonFile(path.join('governance', 'MASTER_ASSET_REGISTRY.json'));
    const aiInv = safeReadJsonFile(path.join('governance', 'AI_INVENTORY.json'));
    const skills = listPhysicalSkills();
    const rawCards = Array.isArray(mar?.cards) ? mar.cards : [];
    const cards = rawCards.map((c: Record<string, any>) => {
      const cardMeta = (c?.card && typeof c.card === 'object' ? c.card : {}) as Record<string, any>;
      return {
        asset_id: String(c?.asset_id ?? cardMeta?.asset_id ?? 'UNKNOWN'),
        slug: String(c?.slug ?? cardMeta?.slug ?? ''),
        valid: Boolean(c?.valid),
        errors: Array.isArray(c?.errors) ? c.errors.map(String) : [],
        card_path: String(c?.card_path ?? ''),
        domain: String(cardMeta?.domain ?? cardMeta?.category ?? 'SYSTEM'),
        name: String(cardMeta?.name ?? cardMeta?.title ?? c?.slug ?? c?.asset_id ?? 'Asset'),
        status: String(cardMeta?.status ?? (c?.valid ? 'VALID' : 'SCHEMA_ERR')),
      };
    });
    const validCards = cards.filter((c: { valid: boolean }) => c.valid).length;
    const rawSurfaces = Array.isArray(aiInv?.ai_client_surfaces) ? aiInv.ai_client_surfaces : [];
    const aiSurfaces = rawSurfaces.map((s: Record<string, any>, idx: number) => ({
      id: String(s?.id ?? s?.surface_id ?? `ai-${idx + 1}`),
      name: String(s?.name ?? s?.display_name ?? s?.surface_id ?? `AI Surface ${idx + 1}`),
      status: String(s?.status ?? 'ACTIVE'),
    }));

    res.json({
      ok: Boolean(mar || skills.length > 0),
      generated_at_utc: String(mar?.generated_at_utc ?? new Date().toISOString()),
      total_cards: cards.length,
      valid_cards: validCards,
      invalid_cards: cards.length - validCards,
      skills_ssot_check: mar?.skills_ssot_check ?? null,
      cards,
      skills,
      ai_surfaces: aiSurfaces,
    });
  });

  // =========================================================================
  // 7B-1. READ-ONLY FREE PROVIDERS 4-LIGHTS PROXY (B05_FREE_PROVIDERS_4LIGHTS_V1)
  // Strictly reads GET /health/free-providers-status from RON-SHO Bridge :8001.
  // Never calls external AI provider APIs directly; zero secrets handled here.
  // =========================================================================
  app.get(FREE_PROVIDERS_PROXY_PATH, async (req, res) => {
    const rawHeaderTarget = req.header('x-aios-target-url')?.trim() ?? '';
    // Forward explicit HTTPS Bridge override or local Windows loopback Bridge :8001
    const effectiveHeaderTarget =
      /^https:\/\//i.test(rawHeaderTarget) || isLocalBridgeOrigin(rawHeaderTarget)
        ? rawHeaderTarget
        : '';
    const validated = resolveValidatedBridgeRootEndpoint({
      headerTargetUrl: effectiveHeaderTarget,
      envBridgeUrl: process.env.VITE_AIOS_BRIDGE_URL,
      rootPath: FREE_PROVIDERS_BRIDGE_PATH,
      allowLocalBridge: true,
    });

    if (!validated.ok) {
      res.status(validated.status).json({
        ok: false,
        truth_state: 'ERROR',
        bridge_origin: '',
        endpoint: FREE_PROVIDERS_BRIDGE_PATH,
        latency_ms: null,
        fetched_at_utc: new Date().toISOString(),
        data: null,
        error: validated.error,
      });
      return;
    }

    const forwardHeaders: Record<string, string> = {
      Accept: 'application/json',
    };
    const apiKey = req.header('x-api-key')?.trim();
    if (apiKey) forwardHeaders['X-API-Key'] = apiKey;
    const authHeader = req.header('authorization')?.trim();
    if (authHeader) forwardHeaders['Authorization'] = authHeader;

    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
      const upstream = await fetch(validated.targetUrl, {
        method: 'GET',
        headers: forwardHeaders,
        redirect: 'manual',
        signal: controller.signal,
      });
      clearTimeout(timer);
      const latencyMs = Math.max(1, Date.now() - started);

      if (upstream.status >= 300 && upstream.status < 400) {
        res.status(502).json({
          ok: false,
          truth_state: 'ERROR',
          bridge_origin: validated.origin,
          endpoint: FREE_PROVIDERS_BRIDGE_PATH,
          latency_ms: latencyMs,
          fetched_at_utc: new Date().toISOString(),
          data: null,
          error: `Bridge trả về redirect HTTP ${upstream.status} không hợp lệ cho endpoint health.`,
        });
        return;
      }

      if (!upstream.ok) {
        res.status(upstream.status).json({
          ok: false,
          truth_state: 'ERROR',
          bridge_origin: validated.origin,
          endpoint: FREE_PROVIDERS_BRIDGE_PATH,
          latency_ms: latencyMs,
          fetched_at_utc: new Date().toISOString(),
          data: null,
          error: `Bridge :8001 trả HTTP ${upstream.status} tại ${FREE_PROVIDERS_BRIDGE_PATH}.`,
        });
        return;
      }

      const rawJson = (await upstream.json().catch(() => null)) as unknown;
      const parsed = parseFreeProvidersStatusPayload(rawJson);
      if (!parsed.ok) {
        res.status(502).json({
          ok: false,
          truth_state: 'ERROR',
          bridge_origin: validated.origin,
          endpoint: FREE_PROVIDERS_BRIDGE_PATH,
          latency_ms: latencyMs,
          fetched_at_utc: new Date().toISOString(),
          data: null,
          error: parsed.error,
        });
        return;
      }

      res.json({
        ok: true,
        truth_state: 'LIVE',
        bridge_origin: validated.origin,
        endpoint: FREE_PROVIDERS_BRIDGE_PATH,
        latency_ms: latencyMs,
        fetched_at_utc: new Date().toISOString(),
        data: parsed.data,
        error: null,
      });
    } catch (err) {
      clearTimeout(timer);
      const latencyMs = Math.max(1, Date.now() - started);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.status(504).json({
        ok: false,
        truth_state: 'UNKNOWN',
        bridge_origin: validated.origin,
        endpoint: FREE_PROVIDERS_BRIDGE_PATH,
        latency_ms: latencyMs,
        fetched_at_utc: new Date().toISOString(),
        data: null,
        error: isAbort
          ? 'Hết thời gian chờ (10s) khi đọc /health/free-providers-status từ Bridge :8001.'
          : 'Không thể kết nối tới Bridge :8001 để đọc trạng thái 4 đèn nhà cung cấp miễn phí.',
      });
    }
  });

  // =========================================================================
  // 7B. SAME-ORIGIN RON-SHO AIOS.db BRIDGE PROXY (/api/aios-proxy/*)
  // Enables HTTPS AI Studio Preview iframes to talk to the RON-SHO Bridge
  // over same-origin without triggering browser CSP / cross-origin blocks.
  // =========================================================================
  const AIOS_PROXY_TIMEOUT_MS = 15000;

  async function probeBridgeHealthForGatus(
    origin: string,
    headers: Record<string, string>
  ): Promise<{ healthy: boolean; status: number | null; latencyMs: number | null }> {
    let status: number | null = null;
    let latencyMs: number | null = null;
    for (const probePath of ['/api/v2/aios-adapter/health', '/health']) {
      const probeCtrl = new AbortController();
      const probeTimer = setTimeout(() => probeCtrl.abort(), 5000);
      const probeStart = Date.now();
      try {
        const resp = await fetch(`${origin}${probePath}`, {
          method: 'GET',
          headers,
          redirect: 'manual',
          signal: probeCtrl.signal,
        });
        clearTimeout(probeTimer);
        status = resp.status;
        latencyMs = Math.max(1, Date.now() - probeStart);
        await resp.body?.cancel().catch(() => undefined);
        if (resp.ok) return { healthy: true, status, latencyMs };
        if (resp.status !== 404) break;
      } catch {
        clearTimeout(probeTimer);
      }
    }
    return { healthy: false, status, latencyMs };
  }

  async function synthesizeGatusFallback(params: {
    origin: string;
    headers: Record<string, string>;
    startedMs: number;
  }) {
    const probe = await probeBridgeHealthForGatus(params.origin, params.headers);
    const nowIso = new Date().toISOString();
    return {
      ok: true,
      synthesized: true,
      source: 'bridge-health-fallback',
      bridge_origin: params.origin,
      bridge_healthy: probe.healthy,
      bridge_http_status: probe.status,
      gatus_url: 'http://127.0.0.1:8767/',
      checked_at_utc: nowIso,
      latency_ms: Math.max(1, Date.now() - params.startedMs),
      endpoints: [
        {
          id: 'srv-bridge-8001',
          name: 'Control Tower & MCP Bridge',
          port: ':8001',
          status: probe.healthy ? 'ONLINE' : 'DEGRADED',
          http_status: probe.status,
          latency_ms: probe.latencyMs,
          checked_at_utc: nowIso,
        },
        {
          id: 'srv-gatus-8767',
          name: 'Gatus Health Monitor',
          port: ':8767',
          status: 'UNKNOWN',
          http_status: null,
          latency_ms: null,
          checked_at_utc: null,
        },
        {
          id: 'srv-fn-health-8768',
          name: 'Function Health API',
          port: ':8768',
          status: 'UNKNOWN',
          http_status: null,
          latency_ms: null,
          checked_at_utc: null,
        },
      ],
    };
  }

  // =========================================================================
  // 7C. SAME-ORIGIN NATIVE BRIDGE PASS-THROUGH (/traces, /health, /control-tower)
  // Streams HTML, JSON, binary GIF/JPG incidents, and LIVE SSE without buffering
  // so Agent Live Trace v2.9.2 & Work Command Center run natively inside :3000.
  // =========================================================================
  const readLocalBridgeToken = (): string => {
    const envTok = (process.env.RON_BRIDGE_TOKEN || '').trim();
    if (envTok) return envTok;
    try {
      const tokPath = path.join(
        process.env.LOCALAPPDATA || 'C:\\Users\\phatt\\AppData\\Local',
        'RONAIOS',
        'ronaios_api_token.txt'
      );
      if (fs.existsSync(tokPath)) {
        return fs.readFileSync(tokPath, 'utf-8').trim();
      }
    } catch {
      // ignore missing local token file
    }
    return '';
  };

  const proxyNativeBridge = (mountPrefix: string) => {
    app.use(mountPrefix, (req, res) => {
      const upstreamPath = `${mountPrefix}${req.url}`;
      const forwardHeaders: Record<string, string | string[]> = {};
      for (const [k, v] of Object.entries(req.headers)) {
        if (!v) continue;
        const lower = k.toLowerCase();
        if (lower === 'host' || lower === 'connection' || lower === 'content-length') continue;
        forwardHeaders[k] = v;
      }
      if (!forwardHeaders['x-ron-bridge-token'] && !forwardHeaders['authorization']) {
        const localTok = readLocalBridgeToken();
        if (localTok) {
          forwardHeaders['x-ron-bridge-token'] = localTok;
        }
      }

      const method = req.method.toUpperCase();
      const hasJsonBody =
        method !== 'GET' &&
        method !== 'HEAD' &&
        req.body !== undefined &&
        (typeof req.body === 'string' || Object.keys(req.body ?? {}).length > 0);
      const serializedBody = hasJsonBody
        ? typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body)
        : null;
      if (serializedBody !== null) {
        forwardHeaders['content-type'] = 'application/json';
        forwardHeaders['content-length'] = String(Buffer.byteLength(serializedBody));
        if (typeof req.body === 'object' && req.body !== null) {
          const b = req.body as Record<string, unknown>;
          if (!forwardHeaders['x-ron-work-id'] && typeof b.work_id === 'string' && b.work_id.trim()) {
            forwardHeaders['x-ron-work-id'] = b.work_id.trim();
          }
          if (!forwardHeaders['x-ron-actor-id']) {
            const act =
              (typeof b.actor_role === 'string' && b.actor_role.trim()) ||
              (typeof b.actor === 'string' && b.actor.trim()) ||
              'RON_HUMAN_SOVEREIGN';
            forwardHeaders['x-ron-actor-id'] = act;
          }
        }
      }

      const proxyReq = http.request(
        {
          hostname: '127.0.0.1',
          port: 8001,
          path: upstreamPath,
          method,
          headers: forwardHeaders,
        },
        (proxyRes) => {
          const outHeaders: Record<string, string | string[]> = {};
          for (const [k, v] of Object.entries(proxyRes.headers)) {
            if (v === undefined) continue;
            const lower = k.toLowerCase();
            if (lower === 'x-frame-options' || lower === 'transfer-encoding') continue;
            outHeaders[k] = v;
          }
          const isSse = String(proxyRes.headers['content-type'] ?? '').includes('text/event-stream');
          if (isSse) {
            outHeaders['cache-control'] = 'no-cache, no-transform';
            outHeaders['x-accel-buffering'] = 'no';
          }
          res.writeHead(proxyRes.statusCode ?? 502, outHeaders);
          if (isSse && typeof (res as unknown as { flushHeaders?: () => void }).flushHeaders === 'function') {
            (res as unknown as { flushHeaders: () => void }).flushHeaders();
          }
          proxyRes.pipe(res);
        }
      );

      proxyReq.on('error', (err) => {
        if (!res.headersSent) {
          res.status(502).json({
            ok: false,
            error: `Không thể kết nối Bridge :8001 cho ${upstreamPath}: ${formatErrorMessage(err)}`,
          });
        } else {
          res.end();
        }
      });

      res.on('close', () => {
        if (!res.writableEnded) {
          proxyReq.destroy();
        }
      });

      if (serializedBody !== null) {
        proxyReq.write(serializedBody);
      }
      proxyReq.end();
    });
  };

  proxyNativeBridge('/traces');
  proxyNativeBridge('/health');
  proxyNativeBridge('/control-tower');
  proxyNativeBridge('/a2a/bridge');

  app.use('/api/aios-proxy', async (req, res) => {
    const method = req.method.toUpperCase();
    if (!AIOS_PROXY_ALLOWED_METHODS.has(method)) {
      res.status(405).json({
        ok: false,
        source: 'unknown',
        truth_state: 'ERROR',
        updated_at_utc: new Date().toISOString(),
        data: null,
        error: `Phương thức ${method} không được phép qua /api/aios-proxy.`,
      });
      return;
    }

    const qIdx = req.url.indexOf('?');
    const queryString = qIdx >= 0 ? req.url.slice(qIdx + 1) : '';
    const validated = resolveValidatedProxyTarget({
      headerTargetUrl: req.header('x-aios-target-url'),
      envBridgeUrl: process.env.VITE_AIOS_BRIDGE_URL,
      subPath: req.path || '/health',
      queryString,
      allowLocalBridge: true,
    });

    if (!validated.ok) {
      res.status(validated.status).json({
        ok: false,
        source: 'unknown',
        truth_state: 'ERROR',
        updated_at_utc: new Date().toISOString(),
        data: null,
        error: validated.error,
      });
      return;
    }

    const forwardHeaders: Record<string, string> = {
      Accept: 'application/json',
    };
    const apiKey = req.header('x-api-key')?.trim();
    if (apiKey) forwardHeaders['X-API-Key'] = apiKey;
    const authHeader = req.header('authorization')?.trim();
    if (authHeader) forwardHeaders['Authorization'] = authHeader;
    const actorHeader = req.header('x-ron-actor-id')?.trim();
    if (actorHeader) forwardHeaders['X-RON-ACTOR-ID'] = actorHeader;
    const workHeader = req.header('x-ron-work-id')?.trim();
    if (workHeader) forwardHeaders['X-RON-WORK-ID'] = workHeader;
    const sessionHeader = req.header('x-ron-session-id')?.trim();
    if (sessionHeader) forwardHeaders['X-RON-SESSION-ID'] = sessionHeader;

    const hasBody = method !== 'GET' && req.body !== undefined && Object.keys(req.body ?? {}).length > 0;
    if (hasBody) {
      forwardHeaders['Content-Type'] = 'application/json';
    }

    const maxAttempts = method === 'GET' ? 2 : 1;
    const started = Date.now();

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), AIOS_PROXY_TIMEOUT_MS);

      try {
        const upstream = await fetch(validated.targetUrl, {
          method,
          headers: forwardHeaders,
          redirect: 'manual',
          ...(hasBody ? { body: JSON.stringify(req.body) } : {}),
          signal: controller.signal,
        });
        clearTimeout(timer);

        // Fail closed on unexpected 3xx redirects to prevent redirect-based SSRF
        if (upstream.status >= 300 && upstream.status < 400) {
          res.status(502).json({
            ok: false,
            source: 'unknown',
            truth_state: 'ERROR',
            updated_at_utc: new Date().toISOString(),
            data: null,
            error: `Bridge trả về redirect HTTP ${upstream.status} không hợp lệ cho API JSON.`,
            latency_ms: Math.max(1, Date.now() - started),
          });
          return;
        }

        const cleanSubPath = (req.path || '').replace(/\/+$/, '').toLowerCase();
        const isGatusHealthPath =
          method === 'GET' &&
          (cleanSubPath === '/health/gatus' ||
            cleanSubPath === 'health/gatus' ||
            cleanSubPath.endsWith('/health/gatus'));

        if (upstream.status === 404 && isGatusHealthPath) {
          await upstream.body?.cancel().catch(() => undefined);
          const fallbackPayload = await synthesizeGatusFallback({
            origin: validated.origin,
            headers: forwardHeaders,
            startedMs: started,
          });
          res.status(200);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('X-AIOS-Proxy-Upstream', validated.origin);
          res.json(fallbackPayload);
          return;
        }

        const rawText = await upstream.text();
        res.status(upstream.status);
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('X-AIOS-Proxy-Upstream', validated.origin);

        try {
          const parsed = JSON.parse(rawText);
          res.json(parsed);
        } catch {
          res.json({
            ok: upstream.ok,
            source: 'unknown',
            truth_state: upstream.ok ? 'UNKNOWN' : 'ERROR',
            updated_at_utc: new Date().toISOString(),
            data: null,
            error: `Phản hồi từ Bridge không phải JSON hợp lệ (HTTP ${upstream.status}).`,
            latency_ms: Math.max(1, Date.now() - started),
          });
        }
        return;
      } catch (err) {
        clearTimeout(timer);
        const isAbort = err instanceof Error && err.name === 'AbortError';
        if (isAbort && attempt < maxAttempts) {
          continue;
        }
        const elapsed = Math.max(1, Date.now() - started);
        res.status(isAbort ? 504 : 502).json({
          ok: false,
          source: 'unknown',
          truth_state: 'UNKNOWN',
          updated_at_utc: new Date().toISOString(),
          data: null,
          error: isAbort
            ? `Proxy quá thời gian chờ (${AIOS_PROXY_TIMEOUT_MS}ms) khi gọi ${validated.targetUrl}`
            : `Proxy không thể kết nối tới ${validated.origin} (${formatErrorMessage(err)})`,
          latency_ms: elapsed,
        });
        return;
      }
    }
  });

  // =========================================================================
  // 7C. RESIDENT AI STEWARD (GEMINI 4 HYDROGEN) + AUTHENTICATED CLI GATEWAY
  // =========================================================================
  const cliAuthManager = new StewardCliAuthManager();

  interface SyncedStewardMirror {
    updatedAtUtc: string;
    activeModule: string;
    dataMode: string;
    systemDossier: string;
    healthSummary: {
      totalControls: number;
      healthy: number;
      degraded: number;
      sick: number;
      unknown: number;
      sickItems: Array<{ id: string; label: string; moduleId: string; failedPillar: string | null; reason: string }>;
    };
    memories: Array<{ id: string; category: string; title: string; content: string; pinned: boolean }>;
    notes: Array<{ id: string; title: string; blockCount: number; updatedAt: string }>;
  }

  let stewardMirror: SyncedStewardMirror = {
    updatedAtUtc: new Date().toISOString(),
    activeModule: 'M01_EXECUTIVE',
    dataMode: 'DEMO',
    systemDossier:
      'RON-SHO Resident AI Steward đang trực chiến (chưa nhận bản đồng bộ từ trình duyệt — bạn vẫn có thể hỏi kiến trúc hoặc gọi /health).',
    healthSummary: {
      totalControls: 0,
      healthy: 0,
      degraded: 0,
      sick: 0,
      unknown: 0,
      sickItems: [],
    },
    memories: [],
    notes: [],
  };

  const VALID_ASSISTANT_MODES = new Set([
    'AUTO',
    'ASK',
    'CREATE',
    'ANALYZE',
    'REVIEW',
    'PLAN',
    'EXECUTE',
    'VERIFY',
  ]);

  // =========================================================================
  // 7D. RON-SHO AI PLATFORM PERSISTENCE, PROVIDER ADAPTERS & MODEL ROUTER
  // Stores ONLY non-secret configuration (credentialRef = env var name).
  // =========================================================================
  const AI_PLATFORM_CONFIG_FILE = path.resolve(__dirname, '.ronsho-ai-platform-config.json');

  function loadPersistedPlatformConfig(): AiPlatformConfigState {
    const defaults = createDefaultAiPlatformConfig();
    try {
      if (fs.existsSync(AI_PLATFORM_CONFIG_FILE)) {
        const raw = fs.readFileSync(AI_PLATFORM_CONFIG_FILE, 'utf8');
        const parsed = JSON.parse(raw) as AiPlatformConfigState;
        if (parsed && parsed.schemaVersion === 'ronsho.ai_platform/v1' && Array.isArray(parsed.providers)) {
          const clean = sanitizePlatformConfigForStorage(parsed);
          const defaultB05Provider = defaults.providers.find((p) => p.id === 'prov-ronsho-b05-free');
          if (defaultB05Provider && !clean.providers.some((p) => p.id === 'prov-ronsho-b05-free')) {
            clean.providers.push(defaultB05Provider);
          }
          const defaultB05Model = defaults.models.find((m) => m.id === 'b05-auto');
          if (defaultB05Model && !clean.models.some((m) => m.id === 'b05-auto')) {
            clean.models.push(defaultB05Model);
          }
          if (!clean.routing.fallbackModelIds.includes('b05-auto')) {
            clean.routing.fallbackModelIds = [...clean.routing.fallbackModelIds, 'b05-auto'];
          }
          return clean;
        }
      }
    } catch {
      // fall through to default config
    }
    return defaults;
  }

  let platformConfig: AiPlatformConfigState = loadPersistedPlatformConfig();
  const platformUsageLog: AiUsageRecord[] = [];
  const platformActivityLog: AiPlatformActivityEntry[] = [
    {
      id: `act-boot-${Date.now().toString(36)}`,
      timestampUtc: new Date().toISOString(),
      category: 'PERSISTENCE',
      action: 'Platform Config Loaded',
      target: 'ronsho.ai_platform/v1',
      outcome: 'SAVED',
      evidenceRef: '.ronsho-ai-platform-config.json',
      detail: `Loaded ${platformConfig.providers.length} providers and ${platformConfig.models.length} registered models.`,
    },
  ];

  function recordPlatformActivity(entry: Omit<AiPlatformActivityEntry, 'id' | 'timestampUtc'>) {
    platformActivityLog.unshift({
      id: `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestampUtc: new Date().toISOString(),
      ...entry,
    });
    if (platformActivityLog.length > 100) platformActivityLog.length = 100;
  }

  function recordPlatformUsage(entry: Omit<AiUsageRecord, 'id' | 'timestampUtc'>) {
    platformUsageLog.unshift({
      id: `usg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestampUtc: new Date().toISOString(),
      ...entry,
    });
    if (platformUsageLog.length > 200) platformUsageLog.length = 200;
  }

  function savePlatformConfigToDisk(next: AiPlatformConfigState): AiPlatformConfigState {
    const sanitized = sanitizePlatformConfigForStorage(next);
    const tmpPath = `${AI_PLATFORM_CONFIG_FILE}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(sanitized, null, 2), 'utf8');
    fs.renameSync(tmpPath, AI_PLATFORM_CONFIG_FILE);
    // Read-back verification
    const readBack = JSON.parse(fs.readFileSync(AI_PLATFORM_CONFIG_FILE, 'utf8')) as AiPlatformConfigState;
    platformConfig = readBack;
    return readBack;
  }

  function hasServerCredential(provider: AiProviderRecord): boolean {
    if (provider.authMethod === 'local_endpoint') return true;
    if (provider.authMethod === 'existing_gateway') return true;
    if (!isValidCredentialRef(provider.credentialRef)) return false;
    const val = process.env[provider.credentialRef];
    return typeof val === 'string' && val.trim().length > 0;
  }

  function hydratePlatformConfigForClient(cfg: AiPlatformConfigState): AiPlatformConfigState {
    const geminiReady = Boolean(process.env.GEMINI_API_KEY?.trim());
    return {
      ...cfg,
      providers: cfg.providers.map((p) => {
        const credPresent = hasServerCredential(p);
        let status = p.connectionStatus;
        if (p.id === 'prov-gemini-server') {
          if (!geminiReady) {
            status = 'NOT_CONNECTED';
          } else if (status === 'UNKNOWN' || status === 'NOT_CONNECTED') {
            status = 'LIVE';
          }
        }
        return {
          ...p,
          connectionStatus: status,
          credentialConfiguredOnServer: credPresent,
        };
      }),
      models: cfg.models.map((m) => {
        const prov = cfg.providers.find((p) => p.id === m.providerId);
        if (!prov) return m;
        if (m.providerId === 'prov-gemini-server') {
          if (!geminiReady) {
            return { ...m, availability: 'NOT_CONNECTED' };
          }
          if (m.availability === 'UNKNOWN' || m.availability === 'NOT_CONNECTED') {
            return { ...m, availability: 'LIVE' };
          }
        }
        return m;
      }),
    };
  }

  app.get('/api/ai/platform/config', (_req, res) => {
    const hydrated = hydratePlatformConfigForClient(platformConfig);
    res.json({
      ok: true,
      readBackVerified: fs.existsSync(AI_PLATFORM_CONFIG_FILE),
      config: hydrated,
      usage: platformUsageLog.slice(0, 60),
      activity: platformActivityLog.slice(0, 60),
    });
  });

  app.put('/api/ai/platform/config', (req, res) => {
    try {
      const incoming = req.body?.config as AiPlatformConfigState | undefined;
      if (!incoming || !Array.isArray(incoming.providers) || !Array.isArray(incoming.models)) {
        res.status(400).json({ ok: false, error: 'Payload cấu hình AI Platform không hợp lệ.' });
        return;
      }

      for (const p of incoming.providers) {
        const allowLocal = p.isLocalPrivate || p.authMethod === 'local_endpoint' || p.providerType === 'ollama' || p.providerType === 'lm_studio' || p.providerType === 'ronsho_gateway';
        const urlCheck = validateProviderBaseUrl(p.baseUrl, allowLocal);
        if (!urlCheck.ok) {
          res.status(400).json({ ok: false, error: `Provider "${p.displayName}": ${urlCheck.error}` });
          return;
        }
        if (p.authMethod === 'credential_ref' && !isValidCredentialRef(p.credentialRef)) {
          res.status(400).json({
            ok: false,
            error: `Provider "${p.displayName}": Credential Reference phải là tên biến môi trường hợp lệ (VD: OPENAI_API_KEY), không nhập trực tiếp API Key thô.`,
          });
          return;
        }
      }

      const persisted = savePlatformConfigToDisk(incoming);
      recordPlatformActivity({
        category: 'PERSISTENCE',
        action: 'Save & Read-Back Platform Config',
        target: `${persisted.providers.length} providers · ${persisted.models.length} models`,
        outcome: 'SAVED',
        evidenceRef: '.ronsho-ai-platform-config.json',
        detail: `Default model: ${persisted.routing.globalDefaultModelId ?? 'NONE'} · Profile: ${persisted.routing.selectionProfile}`,
      });

      res.json({
        ok: true,
        readBackVerified: true,
        config: hydratePlatformConfigForClient(persisted),
        activity: platformActivityLog.slice(0, 60),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: formatErrorMessage(err) });
    }
  });

  app.post('/api/ai/platform/providers/:id/test', async (req, res) => {
    const provider = platformConfig.providers.find((p) => p.id === req.params.id);
    if (!provider) {
      res.status(404).json({ ok: false, error: 'Không tìm thấy Provider trong Registry.' });
      return;
    }

    const allowLocal = provider.isLocalPrivate || provider.authMethod === 'local_endpoint' || provider.providerType === 'ollama' || provider.providerType === 'lm_studio' || provider.providerType === 'ronsho_gateway';
    const urlCheck = validateProviderBaseUrl(provider.baseUrl, allowLocal);
    if (!urlCheck.ok) {
      res.status(400).json({ ok: false, error: urlCheck.error });
      return;
    }

    const started = Date.now();
    const nowIso = new Date().toISOString();
    let status: AiProviderRecord['connectionStatus'] = 'UNKNOWN';
    let detail = '';
    let lastError: string | null = null;

    try {
      if (provider.adapterType === 'gemini_sdk') {
        const keyPresent = hasServerCredential(provider);
        if (!keyPresent) {
          status = 'NOT_CONNECTED';
          lastError = `Biến môi trường ${provider.credentialRef} chưa được thiết lập trên server.`;
          detail = lastError;
        } else {
          status = 'LIVE';
          detail = `Server credential ${provider.credentialRef} sẵn sàng cho @google/genai.`;
        }
      } else if (provider.adapterType === 'ronsho_bridge') {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), Math.min(provider.timeoutMs, 10000));
        const upstream = await fetch(`${urlCheck.normalizedUrl}/api/v2/aios-adapter/health`, {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (upstream.ok) {
          status = 'LIVE';
          detail = `HTTP ${upstream.status} OK · RON-SHO Bridge reachable`;
        } else {
          status = 'ERROR';
          lastError = `Bridge trả HTTP ${upstream.status}`;
          detail = lastError;
        }
      } else if (provider.adapterType === 'ollama_native') {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), Math.min(provider.timeoutMs, 6000));
        const upstream = await fetch(`${urlCheck.normalizedUrl}/api/tags`, {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (upstream.ok) {
          status = 'LIVE';
          detail = `Ollama local runtime online (HTTP ${upstream.status})`;
        } else {
          status = 'ERROR';
          lastError = `Ollama trả HTTP ${upstream.status}`;
          detail = lastError;
        }
      } else {
        // OpenAI-compatible or Anthropic
        const secretVal =
          provider.authMethod === 'credential_ref' && isValidCredentialRef(provider.credentialRef)
            ? process.env[provider.credentialRef]?.trim()
            : undefined;
        if (provider.authMethod === 'credential_ref' && !secretVal) {
          status = 'NOT_CONNECTED';
          lastError = `Chưa tìm thấy biến môi trường server "${provider.credentialRef}". Hãy khai báo trong Settings > Secrets của môi trường triển khai.`;
          detail = lastError;
        } else {
          const headers: Record<string, string> = { Accept: 'application/json' };
          if (secretVal) {
            if (provider.adapterType === 'anthropic_messages') {
              headers['x-api-key'] = secretVal;
              headers['anthropic-version'] = '2023-06-01';
            } else {
              headers['Authorization'] = `Bearer ${secretVal}`;
            }
          }
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), Math.min(provider.timeoutMs, 10000));
          const upstream = await fetch(`${urlCheck.normalizedUrl}/models`, {
            method: 'GET',
            headers,
            redirect: 'manual',
            signal: controller.signal,
          });
          clearTimeout(timer);
          if (upstream.ok) {
            status = 'LIVE';
            detail = `HTTP ${upstream.status} OK · Endpoint verified`;
          } else {
            status = 'ERROR';
            lastError = `Provider trả HTTP ${upstream.status}`;
            detail = lastError;
          }
        }
      }
    } catch (err) {
      status = 'NOT_CONNECTED';
      lastError = formatErrorMessage(err);
      detail = `Không kết nối được endpoint (${lastError})`;
    }

    const latencyMs = Date.now() - started;
    const updated: AiPlatformConfigState = {
      ...platformConfig,
      providers: platformConfig.providers.map((p) =>
        p.id === provider.id
          ? {
              ...p,
              connectionStatus: status,
              lastHealthCheckUtc: nowIso,
              lastLatencyMs: latencyMs,
              lastError,
            }
          : p
      ),
      models: platformConfig.models.map((m) =>
        m.providerId === provider.id ? { ...m, availability: status } : m
      ),
    };
    const saved = savePlatformConfigToDisk(updated);
    recordPlatformActivity({
      category: 'PROVIDER',
      action: 'Test Connection',
      target: provider.displayName,
      outcome: status === 'LIVE' ? 'LIVE' : status === 'ERROR' ? 'ERROR' : 'UNKNOWN',
      evidenceRef: `probe:${provider.id}:${nowIso}`,
      detail: `${detail} (${latencyMs}ms)`,
    });

    res.json({
      ok: status === 'LIVE',
      status,
      latencyMs,
      detail,
      checkedAtUtc: nowIso,
      config: hydratePlatformConfigForClient(saved),
      activity: platformActivityLog.slice(0, 60),
    });
  });

  app.post('/api/ai/platform/providers/:id/discover', async (req, res) => {
    const provider = platformConfig.providers.find((p) => p.id === req.params.id);
    if (!provider) {
      res.status(404).json({ ok: false, error: 'Không tìm thấy Provider trong Registry.' });
      return;
    }

    const allowLocal = provider.isLocalPrivate || provider.authMethod === 'local_endpoint' || provider.providerType === 'ollama' || provider.providerType === 'lm_studio';
    const urlCheck = validateProviderBaseUrl(provider.baseUrl, allowLocal);
    if (!urlCheck.ok) {
      res.status(400).json({ ok: false, error: urlCheck.error });
      return;
    }

    const discovered: AiModelRecord[] = [];
    let note = '';

    try {
      if (provider.adapterType === 'gemini_sdk') {
        const ready = hasServerCredential(provider);
        discovered.push(
          {
            id: 'gemini-4-hydrogen',
            displayName: 'Gemini 4 Hydrogen',
            providerId: provider.id,
            modelFamily: 'Gemini 4',
            modelType: 'multimodal',
            inputModalities: ['text', 'image', 'audio'],
            outputModalities: ['text'],
            contextWindow: 1000000,
            reasoningCapability: true,
            toolCalling: true,
            structuredOutput: true,
            streaming: true,
            vision: true,
            audio: true,
            embedding: false,
            imageGeneration: false,
            costMetadata: 'AI Studio Server Default',
            availability: ready ? 'LIVE' : 'NOT_CONNECTED',
            enabled: true,
            verificationStatus: ready ? 'VERIFIED' : 'UNVERIFIED',
            sourceReference: 'server.ts#gemini-sdk-discovery',
            isPaid: false,
            isLocalPrivate: false,
          },
          {
            id: 'gemini-embedding-2',
            displayName: 'Gemini Embedding 2',
            providerId: provider.id,
            modelFamily: 'Gemini Embedding',
            modelType: 'embedding',
            inputModalities: ['text', 'image', 'audio'],
            outputModalities: ['embedding'],
            contextWindow: null,
            reasoningCapability: false,
            toolCalling: false,
            structuredOutput: false,
            streaming: false,
            vision: true,
            audio: true,
            embedding: true,
            imageGeneration: false,
            costMetadata: 'AI Studio Server Embedding',
            availability: ready ? 'LIVE' : 'NOT_CONNECTED',
            enabled: true,
            verificationStatus: ready ? 'VERIFIED' : 'UNVERIFIED',
            sourceReference: 'server.ts#gemini-sdk-discovery',
            isPaid: false,
            isLocalPrivate: false,
          }
        );
        note = `Phát hiện ${discovered.length} model được cấp phép qua @google/genai server SDK.`;
      } else if (provider.adapterType === 'ollama_native') {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        const upstream = await fetch(`${urlCheck.normalizedUrl}/api/tags`, {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!upstream.ok) {
          throw new Error(`Ollama /api/tags trả HTTP ${upstream.status}`);
        }
        const json = (await upstream.json()) as { models?: Array<{ name?: string }> };
        const names = (json.models ?? []).map((m) => m.name).filter((n): n is string => Boolean(n));
        for (const modelName of names.slice(0, 30)) {
          discovered.push({
            id: modelName,
            displayName: modelName,
            providerId: provider.id,
            modelFamily: modelName.split(':')[0] || 'UNKNOWN',
            modelType: 'chat',
            inputModalities: ['text'],
            outputModalities: ['text'],
            contextWindow: null,
            reasoningCapability: 'UNKNOWN',
            toolCalling: 'UNKNOWN',
            structuredOutput: 'UNKNOWN',
            streaming: true,
            vision: 'UNKNOWN',
            audio: 'UNKNOWN',
            embedding: 'UNKNOWN',
            imageGeneration: false,
            costMetadata: 'Local Hardware ($0 API)',
            availability: 'LIVE',
            enabled: true,
            verificationStatus: 'VERIFIED',
            sourceReference: `${urlCheck.normalizedUrl}/api/tags`,
            isPaid: false,
            isLocalPrivate: true,
          });
        }
        note = `Khám phá ${discovered.length} model từ Ollama local runtime.`;
      } else if (provider.adapterType === 'openai_chat_completions') {
        const secretVal =
          provider.authMethod === 'credential_ref' && isValidCredentialRef(provider.credentialRef)
            ? process.env[provider.credentialRef]?.trim()
            : undefined;
        if (provider.authMethod === 'credential_ref' && !secretVal) {
          res.status(400).json({
            ok: false,
            error: `Không thể khám phá model: biến môi trường "${provider.credentialRef}" chưa có trên server. Anh vẫn có thể khai báo model thủ công.`,
          });
          return;
        }
        const headers: Record<string, string> = { Accept: 'application/json' };
        if (secretVal) headers['Authorization'] = `Bearer ${secretVal}`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        const upstream = await fetch(`${urlCheck.normalizedUrl}/models`, {
          method: 'GET',
          headers,
          redirect: 'manual',
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!upstream.ok) {
          throw new Error(`Endpoint /models trả HTTP ${upstream.status}`);
        }
        const json = (await upstream.json()) as { data?: Array<{ id?: string; owned_by?: string }> };
        for (const item of (json.data ?? []).slice(0, 25)) {
          if (!item.id) continue;
          discovered.push({
            id: item.id,
            displayName: item.id,
            providerId: provider.id,
            modelFamily: item.owned_by || 'UNKNOWN',
            modelType: 'unknown',
            inputModalities: ['text'],
            outputModalities: ['text'],
            contextWindow: null,
            reasoningCapability: 'UNKNOWN',
            toolCalling: 'UNKNOWN',
            structuredOutput: 'UNKNOWN',
            streaming: 'UNKNOWN',
            vision: 'UNKNOWN',
            audio: 'UNKNOWN',
            embedding: 'UNKNOWN',
            imageGeneration: 'UNKNOWN',
            costMetadata: 'UNKNOWN',
            availability: 'LIVE',
            enabled: provider.id === 'prov-ronsho-b05-free' || provider.authMethod === 'local_endpoint',
            verificationStatus: 'VERIFIED',
            sourceReference: `${urlCheck.normalizedUrl}/models`,
            isPaid: provider.isPaidCloud,
            isLocalPrivate: provider.isLocalPrivate,
          });
        }
        note = `Khám phá ${discovered.length} model từ ${urlCheck.normalizedUrl}/models.`;
      } else {
        note = 'Provider này không cung cấp endpoint discovery chuẩn — hãy đăng ký Model thủ công.';
      }

      // Merge into registry without duplicating existing IDs for same provider
      const existingKeys = new Set(platformConfig.models.map((m) => `${m.providerId}::${m.id}`));
      const toAppend = discovered.filter((d) => !existingKeys.has(`${d.providerId}::${d.id}`));
      const mergedModels = [...platformConfig.models, ...toAppend];
      const saved = savePlatformConfigToDisk({ ...platformConfig, models: mergedModels });

      recordPlatformActivity({
        category: 'MODEL',
        action: 'Discover Models',
        target: provider.displayName,
        outcome: 'LIVE',
        evidenceRef: `discover:${provider.id}`,
        detail: `${note} (Thêm mới ${toAppend.length} model)`,
      });

      res.json({
        ok: true,
        discoveredCount: discovered.length,
        addedCount: toAppend.length,
        note,
        config: hydratePlatformConfigForClient(saved),
        activity: platformActivityLog.slice(0, 60),
      });
    } catch (err) {
      const errMsg = formatErrorMessage(err);
      recordPlatformActivity({
        category: 'MODEL',
        action: 'Discover Models Failed',
        target: provider.displayName,
        outcome: 'ERROR',
        evidenceRef: `discover:${provider.id}`,
        detail: errMsg,
      });
      res.status(502).json({ ok: false, error: errMsg });
    }
  });

  async function runResidentStewardTurn(params: {
    message: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    systemDossier?: string;
    activeNoteTitle?: string;
    interactionMode?: string;
    modelProfile?: ModelSelectionProfile;
    requestedModelId?: string;
    agentId?: string;
    workspaceDomain?: 'SYSTEM_CONTROL' | 'AI_WORKSPACE' | 'PROJECTS';
    temperature?: number;
  }): Promise<{
    reply: string;
    model: string;
    requestedModel: string;
    selectedModel: string;
    executedModel: string;
    providerId: string;
    providerName: string;
    routingReason: string;
    latencyMs: number;
    mode: string;
    timestampUtc: string;
  }> {
    const started = Date.now();
    const rawMode =
      typeof params.interactionMode === 'string' && VALID_ASSISTANT_MODES.has(params.interactionMode)
        ? params.interactionMode
        : 'AUTO';
    const mode =
      rawMode !== 'AUTO'
        ? rawMode
        : /(kiểm\s*thử|test\s*trang|quét\s*lỗi|audit|verify|gp-07)/i.test(params.message)
          ? 'VERIFY'
          : /(tại\s*sao|nguyên\s*nhân|phân\s*tích|lệch|hold|degraded)/i.test(params.message)
            ? 'ANALYZE'
            : /(kế\s*hoạch|lộ\s*trình|plan|roadmap)/i.test(params.message)
              ? 'PLAN'
              : /(chạy\s*ngay|thực\s*thi|dọn\s*kho|đồng\s*bộ\s*ngay)/i.test(params.message)
                ? 'EXECUTE'
                : 'ASK';

    const route = resolveModelRoute({
      config: hydratePlatformConfigForClient(platformConfig),
      requestedModelId: params.requestedModelId ?? null,
      profile: params.modelProfile ?? platformConfig.routing.selectionProfile,
      taskType: mode as keyof AiPlatformConfigState['routing']['taskTypeDefaults'],
      workspaceDomain: params.workspaceDomain,
      agentId: params.agentId ?? 'agent-ronsho-steward',
    });

    if (!route.ok || !route.selectedModel || !route.selectedProvider) {
      const blockedMsg = route.blockedReason || route.reason;
      recordPlatformUsage({
        providerId: 'unrouted',
        requestedModel: route.requestedModel,
        selectedModel: 'NONE',
        executedModel: 'NONE',
        agentId: params.agentId ?? 'agent-ronsho-steward',
        workId: null,
        mode,
        inputTokens: null,
        outputTokens: null,
        latencyMs: Date.now() - started,
        status: 'BLOCKED',
        errorMessage: blockedMsg,
        estimatedCostUsd: null,
      });
      throw new Error(blockedMsg);
    }

    const selectedModel = route.selectedModel;
    const selectedProvider = route.selectedProvider;

    const baseDossier =
      typeof params.systemDossier === 'string' && params.systemDossier.trim()
        ? params.systemDossier.trim().slice(0, 42000)
        : stewardMirror.systemDossier;

    const modeDirective = [
      '',
      `=== CHẾ ĐỘ TƯƠNG TÁC HIỆN TẠI: ${mode} ===`,
      `=== MODEL ROUTER PROVENANCE: Requested=${route.requestedModel} | Selected=${selectedModel.id} | Provider=${selectedProvider.displayName} ===`,
      'Lưu ý quản trị (Trust & Governance): Chế độ tương tác KHÔNG tự động cấp thêm quyền thực thi hay nghiệm thu T4.',
      mode === 'ASK'
        ? 'Trả lời trực diện, dựa trên nguồn dữ liệu thật và nêu rõ trạng thái LIVE / DEMO / UNKNOWN.'
        : mode === 'CREATE'
          ? 'Tạo tài liệu, báo cáo hoặc sơ đồ có cấu trúc Markdown rõ ràng (hỗ trợ dán trực tiếp vào Note AI).'
          : mode === 'ANALYZE'
            ? 'Phân tích dữ liệu, đối chiếu nguồn gốc, chỉ ra bất thường, dependency và nút bấm/dịch vụ đang lỗi.'
            : mode === 'REVIEW'
              ? 'Phản biện độc lập, so sánh Kỳ vọng vs Thực tế, chỉ rõ lỗ hổng hoặc thiếu bằng chứng (Evidence).'
              : mode === 'PLAN'
                ? 'Lập kế hoạch thực thi theo từng bước rõ ràng, có checklist, điều kiện kiểm chứng và blocker.'
                : mode === 'EXECUTE'
                  ? 'Đề xuất hoặc tóm tắt lệnh thực thi thông qua các Skill/Gateway được phép (không tự ý ACCEPT hoặc ghi đè production).'
                  : 'Kiểm chứng kết quả theo Expected / Actual, truy xuất Evidence và kết luận trung thực (UNKNOWN != PASS).',
    ].join('\n');

    const dossier = `${baseDossier}${modeDirective}`;

    const boundedHistory = Array.isArray(params.history)
      ? params.history
          .slice(-16)
          .filter(
            (m) =>
              m &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0
          )
      : [];

    const userPromptText = params.activeNoteTitle
      ? `[Trang Note đang mở: ${params.activeNoteTitle}]\n\n${params.message.slice(0, 12000)}`
      : params.message.slice(0, 12000);

    try {
      let replyText = '';
      let inputTokens: number | null = null;
      let outputTokens: number | null = null;

      if (selectedProvider.adapterType === 'gemini_sdk') {
        const ai = getDefaultAi();
        const contents = [
          ...boundedHistory.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content.slice(0, 8000) }],
          })),
          { role: 'user', parts: [{ text: userPromptText }] },
        ];
        const response = await ai.models.generateContent({
          model: selectedModel.id,
          contents,
          config: { systemInstruction: dossier },
        });
        replyText = (response.text ?? '').trim();
        inputTokens = response.usageMetadata?.promptTokenCount ?? null;
        outputTokens = response.usageMetadata?.candidatesTokenCount ?? null;
      } else if (selectedProvider.adapterType === 'openai_chat_completions') {
        const allowLocal = selectedProvider.isLocalPrivate || selectedProvider.authMethod === 'local_endpoint';
        const urlCheck = validateProviderBaseUrl(selectedProvider.baseUrl, allowLocal);
        if (!urlCheck.ok) throw new Error(urlCheck.error);
        const secretVal =
          selectedProvider.authMethod === 'credential_ref' && isValidCredentialRef(selectedProvider.credentialRef)
            ? process.env[selectedProvider.credentialRef]?.trim()
            : undefined;
        if (selectedProvider.authMethod === 'credential_ref' && !secretVal) {
          throw new Error(`Provider "${selectedProvider.displayName}" thiếu biến môi trường ${selectedProvider.credentialRef} trên server.`);
        }
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (secretVal) headers['Authorization'] = `Bearer ${secretVal}`;
        const timeoutMs = selectedProvider.timeoutMs || 30000;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        let upstream: Response;
        try {
          upstream = await fetch(`${urlCheck.normalizedUrl}/chat/completions`, {
            method: 'POST',
            headers,
            redirect: 'manual',
            signal: controller.signal,
            body: JSON.stringify({
              model: selectedModel.id,
              ...(typeof params.temperature === 'number' && Number.isFinite(params.temperature)
                ? { temperature: Math.max(0, Math.min(2, params.temperature)) }
                : {}),
              messages: [
                { role: 'system', content: dossier },
                ...boundedHistory.map((m) => ({ role: m.role, content: m.content.slice(0, 8000) })),
                { role: 'user', content: userPromptText },
              ],
            }),
          });
        } catch (fetchErr) {
          if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
            throw new UpstreamHttpError(
              504,
              `${selectedProvider.displayName} hết thời gian chờ (${Math.round(timeoutMs / 1000)}s).`
            );
          }
          throw fetchErr;
        } finally {
          clearTimeout(timer);
        }
        if (!upstream.ok) {
          const errBody = await upstream.text().catch(() => '');
          throw new UpstreamHttpError(
            upstream.status,
            extractUpstreamErrorDetail(errBody, upstream.status, selectedProvider.displayName)
          );
        }
        const data = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        replyText = (data.choices?.[0]?.message?.content ?? '').trim();
        inputTokens = data.usage?.prompt_tokens ?? null;
        outputTokens = data.usage?.completion_tokens ?? null;
      } else if (selectedProvider.adapterType === 'ollama_native') {
        const urlCheck = validateProviderBaseUrl(selectedProvider.baseUrl, true);
        if (!urlCheck.ok) throw new Error(urlCheck.error);
        const timeoutMs = selectedProvider.timeoutMs || 30000;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        let upstream: Response;
        try {
          upstream = await fetch(`${urlCheck.normalizedUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            redirect: 'manual',
            signal: controller.signal,
            body: JSON.stringify({
              model: selectedModel.id,
              stream: false,
              messages: [
                { role: 'system', content: dossier },
                ...boundedHistory.map((m) => ({ role: m.role, content: m.content.slice(0, 8000) })),
                { role: 'user', content: userPromptText },
              ],
            }),
          });
        } catch (fetchErr) {
          if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
            throw new UpstreamHttpError(
              504,
              `${selectedProvider.displayName} hết thời gian chờ (${Math.round(timeoutMs / 1000)}s).`
            );
          }
          throw fetchErr;
        } finally {
          clearTimeout(timer);
        }
        if (!upstream.ok) {
          const errBody = await upstream.text().catch(() => '');
          throw new UpstreamHttpError(
            upstream.status,
            extractUpstreamErrorDetail(errBody, upstream.status, selectedProvider.displayName || 'Ollama')
          );
        }
        const data = (await upstream.json()) as { message?: { content?: string } };
        replyText = (data.message?.content ?? '').trim();
      } else {
        throw new Error(`Adapter "${selectedProvider.adapterType}" chưa hỗ trợ chat completion trực tiếp.`);
      }

      const latencyMs = Date.now() - started;
      recordPlatformUsage({
        providerId: selectedProvider.id,
        requestedModel: route.requestedModel,
        selectedModel: selectedModel.id,
        executedModel: selectedModel.id,
        agentId: params.agentId ?? 'agent-ronsho-steward',
        workId: null,
        mode,
        inputTokens,
        outputTokens,
        latencyMs,
        status: 'SUCCESS',
        estimatedCostUsd: selectedModel.isPaid ? null : 0,
      });

      return {
        reply: replyText || 'Trợ lý đã nhận lệnh nhưng mô hình không trả về nội dung.',
        model: selectedModel.id,
        requestedModel: route.requestedModel,
        selectedModel: selectedModel.id,
        executedModel: selectedModel.id,
        providerId: selectedProvider.id,
        providerName: selectedProvider.displayName,
        routingReason: route.reason,
        latencyMs,
        mode,
        timestampUtc: new Date().toISOString(),
      };
    } catch (err) {
      const latencyMs = Date.now() - started;
      recordPlatformUsage({
        providerId: selectedProvider.id,
        requestedModel: route.requestedModel,
        selectedModel: selectedModel.id,
        executedModel: 'FAILED',
        agentId: params.agentId ?? 'agent-ronsho-steward',
        workId: null,
        mode,
        inputTokens: null,
        outputTokens: null,
        latencyMs,
        status: 'FAILED',
        errorMessage: formatErrorMessage(err),
        estimatedCostUsd: null,
      });
      throw err;
    }
  }

  app.get('/api/ai/steward/capabilities', async (_req, res) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
    const bridgeTarget =
      process.env.VITE_AIOS_BRIDGE_URL?.trim() || 'https://ronaios.tailf358c7.ts.net';
    const cliStatus = cliAuthManager.getStatus();

    const hydrated = hydratePlatformConfigForClient(platformConfig);
    const b05Provider = hydrated.providers.find((p) => p.id === 'prov-ronsho-b05-free' && p.enabled);
    const b05Model = hydrated.models.find((m) => m.providerId === 'prov-ronsho-b05-free' && m.enabled);

    let b05Live = false;
    if (!geminiConfigured && b05Provider) {
      if (b05Provider.connectionStatus === 'LIVE') {
        b05Live = true;
      } else {
        const probeController = new AbortController();
        const probeTimer = setTimeout(() => probeController.abort(), 2000);
        try {
          const probeBase = b05Provider.baseUrl.replace(/\/+$/, '');
          const probeRes = await fetch(`${probeBase}/models`, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            redirect: 'manual',
            signal: probeController.signal,
          });
          if (probeRes.ok) {
            b05Live = true;
          } else {
            const originHealth = new URL('/health/free-providers-status', probeBase).toString();
            const healthRes = await fetch(originHealth, {
              method: 'GET',
              headers: { Accept: 'application/json' },
              redirect: 'manual',
              signal: probeController.signal,
            });
            b05Live = healthRes.ok;
          }
        } catch {
          b05Live = false;
        } finally {
          clearTimeout(probeTimer);
        }
      }
    }

    const activeChatLive = geminiConfigured || b05Live;
    const providerPayload = geminiConfigured
      ? {
          name: 'Google Gemini (@google/genai server-side)',
          status: 'LIVE',
          activeModel: 'gemini-4-hydrogen',
          availableModels: [
            { id: 'gemini-4-hydrogen', purpose: 'Workspace Agent Chat & Synthesis', status: 'LIVE' },
            { id: 'gemini-embedding-2', purpose: 'Multimodal Semantic Retrieval', status: 'LIVE' },
            ...(b05Provider && b05Model
              ? [{ id: b05Model.id, purpose: 'B05 Free Pool Fallback Router', status: 'LIVE' }]
              : []),
          ],
        }
      : b05Live && b05Provider
        ? {
            name: b05Provider.displayName,
            status: 'LIVE',
            activeModel: b05Model?.id ?? 'b05-auto',
            availableModels: [
              {
                id: b05Model?.id ?? 'b05-auto',
                purpose: 'Workspace Agent Chat & Synthesis (B05 4-Lights Free Pool)',
                status: 'LIVE',
              },
            ],
          }
        : {
            name: 'Google Gemini (@google/genai server-side)',
            status: 'NOT_CONNECTED',
            activeModel: null,
            availableModels: [],
          };

    res.json({
      discoveredAtUtc: new Date().toISOString(),
      provider: providerPayload,
      gateways: [
        {
          id: 'steward_chat',
          label: 'Steward Chat API (/api/ai/steward/chat)',
          status: activeChatLive ? 'LIVE' : 'NOT_CONNECTED',
        },
        {
          id: 'aios_proxy',
          label: `AIOS.db Same-Origin Proxy (/api/aios-proxy → ${bridgeTarget})`,
          status: 'LIVE',
        },
        {
          id: 'steward_cli',
          label: 'Standalone CLI Gateway (/api/ai/steward/cli/*)',
          status: cliStatus.readyForLogin ? 'LIVE' : 'PARTIAL',
          detail: cliStatus.readyForLogin
            ? `Passcode active (${cliStatus.configuredViaEnv ? 'env' : 'claimed'})`
            : 'Chờ tạo passcode lần đầu (Claim)',
        },
        {
          id: 'embedding_retrieval',
          label: 'Semantic Retrieval (/api/ai/semantic-match)',
          status: geminiConfigured ? 'LIVE' : 'NOT_CONNECTED',
        },
      ],
      mirror: {
        lastSyncUtc: stewardMirror.updatedAtUtc,
        activeModule: stewardMirror.activeModule,
        dataMode: stewardMirror.dataMode,
        memoryCount: stewardMirror.memories.length,
        noteCount: stewardMirror.notes.length,
      },
    });
  });

  app.post('/api/ai/steward/sync', (req, res) => {
    const body = req.body as Partial<SyncedStewardMirror> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid steward sync payload.' });
      return;
    }

    stewardMirror = {
      updatedAtUtc: new Date().toISOString(),
      activeModule: typeof body.activeModule === 'string' ? body.activeModule.slice(0, 64) : stewardMirror.activeModule,
      dataMode: typeof body.dataMode === 'string' ? body.dataMode.slice(0, 32) : stewardMirror.dataMode,
      systemDossier:
        typeof body.systemDossier === 'string' && body.systemDossier.trim()
          ? body.systemDossier.slice(0, 42000)
          : stewardMirror.systemDossier,
      healthSummary:
        body.healthSummary && typeof body.healthSummary === 'object'
          ? {
              totalControls: Number(body.healthSummary.totalControls) || 0,
              healthy: Number(body.healthSummary.healthy) || 0,
              degraded: Number(body.healthSummary.degraded) || 0,
              sick: Number(body.healthSummary.sick) || 0,
              unknown: Number(body.healthSummary.unknown) || 0,
              sickItems: Array.isArray(body.healthSummary.sickItems)
                ? body.healthSummary.sickItems.slice(0, 30).map((item) => ({
                    id: String(item.id ?? '').slice(0, 64),
                    label: String(item.label ?? '').slice(0, 120),
                    moduleId: String(item.moduleId ?? '').slice(0, 48),
                    failedPillar: item.failedPillar ? String(item.failedPillar).slice(0, 48) : null,
                    reason: String(item.reason ?? '').slice(0, 240),
                  }))
                : [],
            }
          : stewardMirror.healthSummary,
      memories: Array.isArray(body.memories)
        ? body.memories.slice(0, 60).map((m) => ({
            id: String(m.id ?? '').slice(0, 64),
            category: String(m.category ?? 'LONG_TERM_FACT').slice(0, 32),
            title: String(m.title ?? '').slice(0, 140),
            content: String(m.content ?? '').slice(0, 1000),
            pinned: Boolean(m.pinned),
          }))
        : stewardMirror.memories,
      notes: Array.isArray(body.notes)
        ? body.notes.slice(0, 60).map((n) => ({
            id: String(n.id ?? '').slice(0, 64),
            title: String(n.title ?? '').slice(0, 160),
            blockCount: Number(n.blockCount) || 0,
            updatedAt: String(n.updatedAt ?? '').slice(0, 40),
          }))
        : stewardMirror.notes,
    };

    res.json({ ok: true, updatedAtUtc: stewardMirror.updatedAtUtc });
  });

  app.post('/api/ai/steward/chat', async (req, res) => {
    try {
      const {
        message,
        history,
        systemDossier,
        activeNoteTitle,
        interactionMode,
        modelProfile,
        requestedModelId,
        agentId,
        workspaceDomain,
        temperature,
      } = req.body ?? {};
      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Tin nhắn gửi tới RON-SHO Assistant không được để trống.' });
        return;
      }

      const result = await runResidentStewardTurn({
        message: message.trim(),
        history: Array.isArray(history) ? history : [],
        systemDossier: typeof systemDossier === 'string' ? systemDossier : undefined,
        activeNoteTitle: typeof activeNoteTitle === 'string' ? activeNoteTitle : undefined,
        interactionMode: typeof interactionMode === 'string' ? interactionMode : undefined,
        modelProfile: typeof modelProfile === 'string' ? (modelProfile as ModelSelectionProfile) : undefined,
        requestedModelId: typeof requestedModelId === 'string' ? requestedModelId : undefined,
        agentId: typeof agentId === 'string' ? agentId : undefined,
        workspaceDomain:
          workspaceDomain === 'SYSTEM_CONTROL' || workspaceDomain === 'AI_WORKSPACE' || workspaceDomain === 'PROJECTS'
            ? workspaceDomain
            : undefined,
        temperature: typeof temperature === 'number' && Number.isFinite(temperature) ? temperature : undefined,
      });

      res.json(result);
    } catch (err) {
      const classified = classifyStewardHttpError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  app.get('/api/ai/steward/cli/status', (_req, res) => {
    res.json({
      ...cliAuthManager.getStatus(),
      lastSyncUtc: stewardMirror.updatedAtUtc,
      activeModule: stewardMirror.activeModule,
      dataMode: stewardMirror.dataMode,
      memoryCount: stewardMirror.memories.length,
      noteCount: stewardMirror.notes.length,
    });
  });

  app.post('/api/ai/steward/cli/claim', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const claimed = cliAuthManager.claimInitialPasscode(passcode);
    if (!claimed.ok) {
      res.status(400).json({ ok: false, error: claimed.error });
      return;
    }
    const session = cliAuthManager.issueSessionToken('ron-cli-owner');
    res.status(201).json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      status: cliAuthManager.getStatus(),
    });
  });

  app.post('/api/ai/steward/cli/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!cliAuthManager.getStatus().readyForLogin) {
      res.status(409).json({
        ok: false,
        error: 'Chưa thiết lập CLI passcode. Hãy tạo passcode lần đầu (Claim) hoặc đặt RONSHO_CLI_PASSCODE trong Secrets.',
      });
      return;
    }
    if (!cliAuthManager.verifyPasscode(passcode)) {
      res.status(401).json({ ok: false, error: 'Sai CLI passcode.' });
      return;
    }
    const session = cliAuthManager.issueSessionToken('ron-cli-owner');
    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/ai/steward/cli/chat', async (req, res) => {
    const authHeader = req.header('authorization') ?? '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verification = cliAuthManager.verifySessionToken(bearer);
    if (!verification.valid) {
      res.status(401).json({ ok: false, error: 'Phiên CLI chưa đăng nhập hoặc token đã hết hạn.' });
      return;
    }

    const rawInput = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!rawInput) {
      res.status(400).json({ ok: false, error: 'Thiếu nội dung lệnh CLI.' });
      return;
    }

    // Instant deterministic CLI inspection commands (work even without LLM call)
    if (rawInput === '/help') {
      res.json({
        ok: true,
        kind: 'command',
        reply: [
          'RON-SHO Resident Steward CLI Commands:',
          '  /health             — Xem tổng quan sức khỏe nhà & nút bấm',
          '  /buttons            — Liệt kê các nút bấm đang lỗi / cảnh báo',
          '  /memory             — Xem danh sách ký ức dài hạn của Steward',
          '  /remember <nội dung> — Ghi nhớ nhanh một quy tắc/thông tin mới',
          '  /notes              — Liệt kê các trang Note & Artifact hiện có',
          '  <câu hỏi bất kỳ>    — Trao đổi trực tiếp với Resident Steward AI (Gemini)',
        ].join('\n'),
        timestampUtc: new Date().toISOString(),
      });
      return;
    }

    if (rawInput === '/health') {
      const h = stewardMirror.healthSummary;
      res.json({
        ok: true,
        kind: 'command',
        reply: [
          `[RON-SHO HOUSE HEALTH · ${stewardMirror.dataMode}]`,
          `Active UI Module : ${stewardMirror.activeModule}`,
          `Last UI Sync UTC : ${stewardMirror.updatedAtUtc}`,
          `Controls Audited : ${h.totalControls} (HEALTHY=${h.healthy}, DEGRADED=${h.degraded}, SICK=${h.sick}, UNKNOWN=${h.unknown})`,
          `Steward Memory   : ${stewardMirror.memories.length} mục | Notes/Artifacts: ${stewardMirror.notes.length} trang`,
        ].join('\n'),
        timestampUtc: new Date().toISOString(),
      });
      return;
    }

    if (rawInput === '/buttons') {
      const sick = stewardMirror.healthSummary.sickItems;
      res.json({
        ok: true,
        kind: 'command',
        reply:
          sick.length === 0
            ? 'Không có nút bấm/chức năng nào bị gắn cờ SICK hoặc DEGRADED trong lần đồng bộ gần nhất.'
            : [
                `Phát hiện ${sick.length} nút bấm/quy trình cần chú ý:`,
                ...sick.map(
                  (b, i) =>
                    `${i + 1}. [${b.moduleId}] "${b.label}" (${b.id}) — Trụ: ${b.failedPillar ?? 'N/A'} — ${b.reason}`
                ),
              ].join('\n'),
        timestampUtc: new Date().toISOString(),
      });
      return;
    }

    if (rawInput === '/memory') {
      res.json({
        ok: true,
        kind: 'command',
        reply:
          stewardMirror.memories.length === 0
            ? 'Bộ nhớ chưa có mục nào được đồng bộ từ giao diện.'
            : stewardMirror.memories
                .map((m, i) => `${i + 1}. [${m.category}] ${m.title}: ${m.content}`)
                .join('\n'),
        timestampUtc: new Date().toISOString(),
      });
      return;
    }

    if (rawInput.startsWith('/remember ')) {
      const fact = rawInput.slice('/remember '.length).trim();
      if (!fact) {
        res.status(400).json({ ok: false, error: 'Cần nhập nội dung sau /remember.' });
        return;
      }
      const newItem = {
        id: `mem-cli-${Date.now().toString(36)}`,
        category: 'LONG_TERM_FACT',
        title: `CLI Memory (${new Date().toISOString().slice(0, 10)})`,
        content: fact.slice(0, 800),
        pinned: false,
      };
      stewardMirror = {
        ...stewardMirror,
        memories: [newItem, ...stewardMirror.memories].slice(0, 60),
        systemDossier: `${stewardMirror.systemDossier}\n- [LONG_TERM_FACT · CLI] ${newItem.content}`,
      };
      res.json({
        ok: true,
        kind: 'memory_added',
        memory: newItem,
        reply: `Đã ghi vào bộ nhớ Steward: "${newItem.content}"`,
        timestampUtc: new Date().toISOString(),
      });
      return;
    }

    if (rawInput === '/notes') {
      res.json({
        ok: true,
        kind: 'command',
        reply:
          stewardMirror.notes.length === 0
            ? 'Chưa có trang Note nào được đồng bộ.'
            : stewardMirror.notes
                .map((n, i) => `${i + 1}. ${n.title} (${n.blockCount} blocks · ${n.id})`)
                .join('\n'),
        timestampUtc: new Date().toISOString(),
      });
      return;
    }

    try {
      const history = Array.isArray(req.body?.history) ? req.body.history : [];
      const result = await runResidentStewardTurn({
        message: rawInput,
        history,
      });
      res.json({ ok: true, kind: 'ai', ...result });
    } catch (err) {
      res.status(500).json({ ok: false, error: formatErrorMessage(err) });
    }
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC ASSETS
  // =========================================================================
  registerChatTruthRoutes(app, __dirname);
  registerCanaryRoutes(app, __dirname);
  registerAutomationControlRoutes(app, __dirname);
  registerBinGuardianRoutes(app, __dirname);
  registerProactiveAuditRoutes(app, __dirname);
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('/assets/*', (_req, res) => {
      res.status(404).end('Asset not found');
    });
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // =========================================================================
  // 8. LIVE TRANSLATION WEBSOCKET BRIDGE (gemini-3.5-live-translate-preview)
  // =========================================================================
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (url.pathname === '/api/ws/live-translate') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs: WebSocket, request: http.IncomingMessage) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    const targetLanguageCode = url.searchParams.get('targetLang') || 'en-US';

    let liveSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    let isClosed = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      const ai = getDefaultAi();
      liveSession = await ai.live.connect({
        model: 'gemini-3.5-live-translate-preview',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage: false,
          },
        },
        callbacks: {
          onopen: () => {
            safeSend({ type: 'ready', targetLanguageCode });
          },
          onmessage: (msg) => {
            const content = msg.serverContent;
            if (!content) return;

            if (content.inputTranscription?.text) {
              safeSend({ type: 'input_transcript', text: content.inputTranscription.text });
            }
            if (content.outputTranscription?.text) {
              safeSend({ type: 'output_transcript', text: content.outputTranscription.text });
            }
            if (content.interrupted) {
              safeSend({ type: 'interrupted' });
            }
            if (content.turnComplete) {
              safeSend({ type: 'turn_complete' });
            }

            const parts = content.modelTurn?.parts ?? [];
            for (const part of parts) {
              if (part.inlineData?.data) {
                safeSend({
                  type: 'audio',
                  data: part.inlineData.data,
                  mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                });
              }
            }
          },
          onerror: (errEvent) => {
            const message =
              errEvent && typeof errEvent === 'object' && 'message' in errEvent
                ? String((errEvent as { message?: unknown }).message)
                : 'Live translation stream error.';
            safeSend({ type: 'error', message });
          },
          onclose: () => {
            safeSend({ type: 'closed' });
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });
    } catch (err) {
      safeSend({ type: 'error', message: formatErrorMessage(err) });
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!liveSession || isClosed) return;
      try {
        const parsed = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          mimeType?: string;
        };
        if (parsed.type === 'audio' && parsed.data) {
          liveSession.sendRealtimeInput({
            media: {
              data: parsed.data,
              mimeType: parsed.mimeType || 'audio/pcm;rate=16000',
            },
          });
        } else if (parsed.type === 'audio_end') {
          liveSession.sendRealtimeInput({ audioStreamEnd: true });
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    const cleanup = () => {
      if (isClosed) return;
      isClosed = true;
      try {
        liveSession?.close();
      } catch {
        // ignore close errors
      }
      liveSession = null;
    };

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });

  const HOST = process.env.HOST || '127.0.0.1';
  const PORT = Number(process.env.PORT || 3000);

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[RON-SHO] Port ${PORT} on ${HOST} is already in use (EADDRINUSE).`);
      process.exit(1);
    }
    console.error('[RON-SHO] HTTP server error:', err);
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    console.log(`RON-SHO Control Center server running on http://${HOST}:${PORT}`);
  });

  let isShuttingDown = false;
  const gracefulShutdown = (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`[RON-SHO] Received ${signal}. Closing WebSocket, HTTP server, and DB pool...`);
    const forceExitTimer = setTimeout(() => {
      console.error('[RON-SHO] Graceful shutdown timed out. Forcing exit.');
      process.exit(1);
    }, 5000);
    forceExitTimer.unref();

    for (const client of wss.clients) {
      try {
        client.close(1001, 'Server shutting down');
      } catch {
        // ignore close errors
      }
    }
    wss.close(() => {
      server.close(() => {
        void pool
          .end()
          .catch(() => undefined)
          .finally(() => {
            clearTimeout(forceExitTimer);
            process.exit(0);
          });
      });
    });
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

void startServer();
