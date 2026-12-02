import 'dotenv/config';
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
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC ASSETS
  // =========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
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

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`RON-SHO Control Center server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
