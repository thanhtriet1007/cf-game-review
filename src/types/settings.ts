import { z } from 'zod';

export type Locale = 'vi' | 'en';

export type LocalProvider = 'ollama' | 'lmstudio' | 'custom';

export interface ExtensionSettings {
  provider: LocalProvider;
  endpointUrl: string;
  model: string;
  locale: Locale;
  stripTemplateBoilerplate: boolean;
  maxJourneySubmissions: number;
  contextTokenBudget: number;
  temperature: number;
  showStatusPageBadges: boolean;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  provider: 'ollama',
  endpointUrl: 'http://localhost:11434',
  model: 'qwen2.5-coder:3b',
  locale: 'vi',
  stripTemplateBoilerplate: true,
  maxJourneySubmissions: 6,
  contextTokenBudget: 4096,
  temperature: 0.25,
  showStatusPageBadges: true,
};

export const PROVIDER_PRESETS: Record<
  LocalProvider,
  { label: string; defaultEndpoint: string; modelsHint: string }
> = {
  ollama: {
    label: 'Ollama (Local)',
    defaultEndpoint: 'http://localhost:11434',
    modelsHint: 'qwen2.5-coder:7b, qwen2.5-coder:14b, deepseek-r1:14b',
  },
  lmstudio: {
    label: 'LM Studio (Local)',
    defaultEndpoint: 'http://localhost:1234',
    modelsHint: 'qwen2.5-coder-7b-instruct, deepseek-r1-distill-qwen-14b',
  },
  custom: {
    label: 'Custom OpenAI-Compatible',
    defaultEndpoint: 'http://localhost:8080',
    modelsHint: 'llama.cpp server, vLLM, LocalAI, Jan',
  },
};

export const ExtensionSettingsSchema = z.object({
  provider: z.enum(['ollama', 'lmstudio', 'custom']),
  endpointUrl: z.string().url(),
  model: z.string().min(1),
  locale: z.enum(['vi', 'en']),
  stripTemplateBoilerplate: z.boolean(),
  maxJourneySubmissions: z.number().int().min(1).max(12),
  contextTokenBudget: z.number().int().min(2048).max(65536),
  temperature: z.number().min(0).max(1),
  showStatusPageBadges: z.boolean(),
});

export interface LocalModelInfo {
  id: string;
  name: string;
  sizeBytes?: number;
  parameterSize?: string;
  quantization?: string;
}

export interface EngineHealthResult {
  ok: boolean;
  provider: LocalProvider;
  endpointUrl: string;
  models: LocalModelInfo[];
  errorCode?: 'CONNECTION_REFUSED' | 'CORS_FORBIDDEN' | 'HTTP_ERROR' | 'TIMEOUT' | 'UNKNOWN';
  errorMessage?: string;
}
