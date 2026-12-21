import { MOVE_CLASSIFICATIONS } from '@/types/review';
import type {
  EngineHealthResult,
  ExtensionSettings,
  LocalModelInfo,
} from '@/types/settings';

const OLLAMA_REVIEW_JSON_SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    overallSummary: { type: 'string' },
    yourTimeComplexity: { type: 'string' },
    yourSpaceComplexity: { type: 'string' },
    optimalTimeComplexity: { type: 'string' },
    optimalSpaceComplexity: { type: 'string' },
    moves: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          startLine: { type: 'integer' },
          endLine: { type: 'integer' },
          classification: {
            type: 'string',
            enum: [...MOVE_CLASSIFICATIONS],
          },
          coachComment: { type: 'string' },
          bestLineTitle: { type: 'string' },
          bestLineCode: { type: 'string' },
          bestLineExplanation: { type: 'string' },
        },
        required: [
          'title',
          'startLine',
          'endLine',
          'classification',
          'coachComment',
        ],
      },
    },
    journeySummary: { type: 'string' },
    journeyNotes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          submissionId: { type: 'integer' },
          classification: {
            type: 'string',
            enum: [...MOVE_CLASSIFICATIONS],
          },
          coachNote: { type: 'string' },
        },
        required: ['submissionId', 'coachNote'],
      },
    },
    habitsDetected: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'headline',
    'overallSummary',
    'yourTimeComplexity',
    'yourSpaceComplexity',
    'optimalTimeComplexity',
    'optimalSpaceComplexity',
    'moves',
  ],
};

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export async function testLocalEngineConnection(
  settings: Pick<ExtensionSettings, 'provider' | 'endpointUrl'>,
): Promise<EngineHealthResult> {
  const base = normalizeBaseUrl(settings.endpointUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    if (settings.provider === 'ollama') {
      const res = await fetch(`${base}/api/tags`, {
        method: 'GET',
        signal: controller.signal,
      });
      if (res.status === 403) {
        return {
          ok: false,
          provider: settings.provider,
          endpointUrl: base,
          models: [],
          errorCode: 'CORS_FORBIDDEN',
          errorMessage:
            'Ollama rejected the extension origin (HTTP 403). Set OLLAMA_ORIGINS=chrome-extension://* and restart Ollama.',
        };
      }
      if (!res.ok) {
        return {
          ok: false,
          provider: settings.provider,
          endpointUrl: base,
          models: [],
          errorCode: 'HTTP_ERROR',
          errorMessage: `Ollama returned HTTP ${res.status}`,
        };
      }
      const data = (await res.json()) as {
        models?: Array<{
          name: string;
          size?: number;
          details?: { parameter_size?: string; quantization_level?: string };
        }>;
      };
      const models: LocalModelInfo[] = (data.models ?? []).map((m) => ({
        id: m.name,
        name: m.name,
        sizeBytes: m.size,
        parameterSize: m.details?.parameter_size,
        quantization: m.details?.quantization_level,
      }));
      return {
        ok: true,
        provider: settings.provider,
        endpointUrl: base,
        models,
      };
    }

    // LM Studio & Custom OpenAI-compatible
    const res = await fetch(`${base}/v1/models`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (res.status === 403) {
      return {
        ok: false,
        provider: settings.provider,
        endpointUrl: base,
        models: [],
        errorCode: 'CORS_FORBIDDEN',
        errorMessage: 'Local server rejected extension origin (HTTP 403). Enable CORS in LM Studio.',
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        provider: settings.provider,
        endpointUrl: base,
        models: [],
        errorCode: 'HTTP_ERROR',
        errorMessage: `Local server returned HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as {
      data?: Array<{ id: string }>;
    };
    const models: LocalModelInfo[] = (data.data ?? []).map((m) => ({
      id: m.id,
      name: m.id,
    }));
    return {
      ok: true,
      provider: settings.provider,
      endpointUrl: base,
      models,
    };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      provider: settings.provider,
      endpointUrl: base,
      models: [],
      errorCode: isAbort ? 'TIMEOUT' : 'CONNECTION_REFUSED',
      errorMessage: isAbort
        ? 'Timed out connecting to local AI server.'
        : 'Cannot reach local AI server. Make sure Ollama or LM Studio is running.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export interface LocalCompletionOptions {
  settings: ExtensionSettings;
  systemPrompt: string;
  userPrompt: string;
  onChunk?: (accumulatedText: string) => void;
  timeoutMs?: number;
}

export async function runLocalCompletion(
  opts: LocalCompletionOptions,
): Promise<string> {
  const { settings, systemPrompt, userPrompt, onChunk, timeoutMs = 240000 } = opts;
  const base = normalizeBaseUrl(settings.endpointUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (settings.provider === 'ollama') {
      const res = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: settings.model,
          stream: true,
          format: OLLAMA_REVIEW_JSON_SCHEMA,
          options: {
            temperature: settings.temperature,
            num_ctx: settings.contextTokenBudget,
            num_predict: 1800,
          },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });

      if (res.status === 403) {
        throw new Error(
          'CORS_FORBIDDEN: Ollama rejected the extension origin (HTTP 403). Configure OLLAMA_ORIGINS=chrome-extension://* and restart Ollama.',
        );
      }
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Ollama error HTTP ${res.status}: ${text || res.statusText}`);
      }

      if (!res.body) {
        const json = (await res.json()) as { message?: { content?: string } };
        return json.message?.content ?? '';
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let lastEmit = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          try {
            const parsed = JSON.parse(line) as {
              message?: { content?: string; thinking?: string };
              done?: boolean;
            };
            const piece = parsed.message?.content ?? '';
            if (piece) {
              accumulated += piece;
              const now = Date.now();
              if (onChunk && now - lastEmit > 250) {
                lastEmit = now;
                onChunk(accumulated);
              }
            }
          } catch {
            // Skip malformed ndjson fragment
          }
        }
      }

      return accumulated;
    }

    // LM Studio / OpenAI-compatible endpoint
    const res = await fetch(`${base}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: settings.model,
        temperature: settings.temperature,
        stream: true,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (res.status === 403) {
      throw new Error(
        'CORS_FORBIDDEN: Local server rejected extension origin (HTTP 403). Enable CORS in LM Studio settings.',
      );
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Local AI HTTP ${res.status}: ${text || res.statusText}`);
    }

    if (!res.body) {
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return json.choices?.[0]?.message?.content ?? '';
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';
    let lastEmit = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const piece = parsed.choices?.[0]?.delta?.content ?? '';
          if (piece) {
            accumulated += piece;
            const now = Date.now();
            if (onChunk && now - lastEmit > 250) {
              lastEmit = now;
              onChunk(accumulated);
            }
          }
        } catch {
          // Ignore partial SSE chunk
        }
      }
    }

    return accumulated;
  } finally {
    clearTimeout(timer);
  }
}
