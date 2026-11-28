import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  AVAILABLE_AI_ROLES,
  AVAILABLE_MODELS,
  DEFAULT_OPTIONS,
  DEFAULT_WORKFLOWS,
  FORMALITY,
  LANGUAGES,
  LANGUAGE_LEVELS,
  MODEL_ID_ALIASES,
  MODEL_NAMES,
  normalizeAiConfig,
  OPTIONS_CHECKBOXES,
  TIER_LIMITS,
  TONES,
} from '@/lib/constants';
import { MODELS, MODEL_ID_ALIASES as BACKEND_MODEL_ID_ALIASES } from '../../../backend/src/config/models.config';
import { ROLES } from '../../../backend/src/config/roles.config';
import { TIER_LIMITS as BACKEND_TIER_LIMITS } from '../../../backend/src/config/tier-limits.config';
import {
  BOOLEAN_TRANSFORMATION_KEYS,
  FORMALITY_VALUES,
  LANGUAGE_LEVEL_VALUES,
  LANGUAGE_NAMES,
  LANGUAGE_VALUES,
  TONE_VALUES,
  TRANSFORMATION_OPTION_KEYS,
} from '../../../backend/src/config/transformation-options.config';

describe('UI/backend configuration parity', () => {
  it('documents the AI-symbol preference in the root README', () => {
    const readme = readFileSync(resolve(__dirname, '../../../README.md'), 'utf8');
    expect(readme).toContain('**Avoid common AI symbols**');
    expect(readme).toContain('enabled by default in the UI and configurable per assistant');
    expect(readme).toContain('prompt-level preference');
    expect(readme).toContain('not post-processed or mechanically stripped');
    expect(readme).toContain('not an AI detector');
  });

  it('keeps models, roles, tiers, and transformation values aligned', () => {
    expect([...AVAILABLE_MODELS].sort()).toEqual(MODELS.map(model => model.id).sort());
    expect(Object.keys(MODEL_NAMES).sort()).toEqual(MODELS.map(model => model.id).sort());
    expect(MODEL_NAMES).toMatchObject({
      'qwen-qwen3.8-flash': 'Qwen3.8 Flash',
      'open-router-free': 'OpenRouter Free',
      'openai-gpt-6-luna': 'GPT-6 Luna',
      'anthropic-claude-haiku-5.5': 'Claude Haiku 5.5',
    });
    expect(AVAILABLE_MODELS[0]).toBe('qwen-qwen3.8-flash');
    for (const workflow of DEFAULT_WORKFLOWS) {
      expect(workflow.configs).toHaveLength(3);
      expect(workflow.configs.map(config => config.model)).toEqual(['qwen-qwen3.8-flash', 'openai-gpt-6-luna', 'open-router-free']);
      expect(new Set(workflow.configs.map(config => config.id)).size).toBe(3);
      expect(new Set(workflow.configs.map(config => JSON.stringify(config.options))).size).toBe(3);
      expect(workflow.configs.every(config => config.enabled)).toBe(true);
      expect(workflow.configs.every(config => config.aiRoleId === (workflow.name === 'Formal Email' ? 'email_assistant' : 'editor'))).toBe(true);
    }
    expect(TIER_LIMITS.free).toMatchObject({ maxTextLength: 1000, maxContextLength: 2500 });
    for (const role of ROLES) expect([...role.allowedModels].sort()).toEqual([...AVAILABLE_MODELS].sort());
    for (const model of ['openai-gpt-6-luna', 'anthropic-claude-haiku-5.5']) expect(normalizeAiConfig({ id: 1, model }).model).toBe(model);
    expect(AVAILABLE_AI_ROLES.map(role => role.id).sort()).toEqual(ROLES.map(role => role.id).sort());
    expect(AVAILABLE_AI_ROLES.map(role => role.id)).toEqual(['editor', 'email_assistant']);

    for (const tier of ['free', 'plus', 'premium'] as const) {
      expect(TIER_LIMITS[tier]).toEqual({
        maxTextLength: BACKEND_TIER_LIMITS[tier].maxUserTextLength,
        maxContextLength: BACKEND_TIER_LIMITS[tier].maxContextTextLength,
        maxBatchSize: BACKEND_TIER_LIMITS[tier].maxBatchSize,
        availableModels: MODELS.filter(model => model.allowedTiers.includes(tier)).map(model => model.id),
      });
    }

    expect(FORMALITY).toEqual(FORMALITY_VALUES);
    expect(TONES).toEqual(TONE_VALUES);
    expect(LANGUAGE_LEVELS.map(level => level.value || 'default')).toEqual(LANGUAGE_LEVEL_VALUES);
    expect(LANGUAGES.filter(language => language.code).map(language => language.code)).toEqual(LANGUAGE_VALUES);
    expect(Object.keys(OPTIONS_CHECKBOXES)).toEqual(BOOLEAN_TRANSFORMATION_KEYS);
    expect([
      ...Object.keys(OPTIONS_CHECKBOXES),
      'formality',
      'tone',
      'languageLevel',
      'translateTo',
    ]).toEqual(TRANSFORMATION_OPTION_KEYS);
    expect(MODELS.find(model => model.id === 'open-router-free')?.contextWindow).toBe(200000);
    expect(MODELS.find(model => model.id === 'openai-gpt-6-luna')?.contextWindow).toBe(1050000);
    expect(MODELS.find(model => model.id === 'qwen-qwen3.8-flash')?.contextWindow).toBe(1000000);
  });

  it('offers only the supported translation targets with matching prompt names', () => {
    expect(LANGUAGES).toEqual([
      { code: '', name: 'No Translation' },
      { code: 'en', name: 'English' },
      { code: 'zh', name: 'Chinese' },
      { code: 'fr', name: 'French' },
      { code: 'de', name: 'German' },
      { code: 'pt', name: 'European Portuguese' },
      { code: 'ru', name: 'Russian' },
      { code: 'es', name: 'Spanish' },
      { code: 'uk', name: 'Ukrainian' },
    ]);
    expect(Object.entries(LANGUAGE_NAMES)).toEqual(
      LANGUAGES.filter(language => language.code).map(({ code, name }) => [code, name]),
    );
  });

  it('migrates retired model IDs the same way as the API and preserves assistant settings', () => {
    expect(MODEL_ID_ALIASES).toEqual(BACKEND_MODEL_ID_ALIASES);
    const options = { ...DEFAULT_OPTIONS, tone: 'Polite' as const };
    const stored = { id: 42, aiRoleId: 'email_assistant' as const, options, enabled: false };
    for (const [legacyId, currentId] of Object.entries(MODEL_ID_ALIASES)) {
      expect(normalizeAiConfig({ ...stored, model: legacyId })).toEqual({ ...stored, model: currentId });
    }
  });

  it('migrates legacy roles and unknown models safely', () => {
    expect(DEFAULT_OPTIONS.avoidCommonAiSymbols).toBe(true);
    expect(normalizeAiConfig({ id: 0, options: { improve: false } as never }).options.avoidCommonAiSymbols).toBe(true);
    expect(normalizeAiConfig({ id: 0, options: { avoidCommonAiSymbols: false } as never }).options.avoidCommonAiSymbols).toBe(false);
    expect(normalizeAiConfig({
      id: 1,
      model: 'local-debug-model',
      aiRole: 'Professional Email Assistant',
      options: {
        ...DEFAULT_OPTIONS,
        shorten: true,
        lengthen: true,
        formality: 'Professional',
        tone: 'Neutral',
        surprise: true,
      } as never,
    })).toEqual(expect.objectContaining({
      model: 'qwen-qwen3.8-flash',
      aiRoleId: 'email_assistant',
      options: expect.objectContaining({
        shorten: true,
        lengthen: false,
        formality: 'Neutral',
        tone: 'Confident',
      }),
    }));

    expect(normalizeAiConfig({ id: 2, aiRole: 'Unknown role' })).toEqual(
      expect.objectContaining({ model: 'qwen-qwen3.8-flash', aiRoleId: 'editor' })
    );
  });

  it.each([
    { aiRoleId: 'summarizer' as never },
    { aiRole: 'Summarizer Assistant' },
  ])('falls back for a retired saved role while preserving user settings %#', storedRole => {
    const options = { ...DEFAULT_OPTIONS, shorten: true, lengthen: false, tone: 'Polite' as const };
    expect(normalizeAiConfig({ id: 42, ...storedRole, model: AVAILABLE_MODELS[0], options, enabled: false })).toEqual({
      id: 42, aiRoleId: 'editor', model: AVAILABLE_MODELS[0], options, enabled: false,
    });
  });
});
