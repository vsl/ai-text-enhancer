import { generationSettings } from '../../../src/services/generation-settings';
import { MODELS, getModelById, getModelsByProvider, getModelsByTier } from '../../../src/config/models.config';

describe('Models Configuration', () => {
  it('defines the current generation models and their prices', () => {
    expect(MODELS).toEqual([
      expect.objectContaining({
        id: 'open-router-free',
        provider: 'openrouter',
        providerModelId: 'openrouter/free',
        structuredOutputMode: 'json-schema',
        contextWindow: 200000,
      }),
      expect.objectContaining({
        id: 'qwen-qwen3.8-flash',
        provider: 'openrouter',
        providerModelId: 'qwen/qwen3.8-flash',
        structuredOutputMode: 'json-schema',
        contextWindow: 1000000,
        reasoningEnabled: false,
        costPer1kTokens: { input: 0.00015, output: 0.00047 },
      }),
      expect.objectContaining({
        id: 'openai-gpt-6-luna',
        providerModelId: 'openai/gpt-6-luna',
        serviceTier: 'flex',
        reasoningEffort: 'none',
        contextWindow: 1050000,
        costPer1kTokens: { input: 0.00005, output: 0.00025 },
      }),
      expect.objectContaining({ id: 'anthropic-claude-haiku-5.5', providerModelId: 'anthropic/claude-haiku-5.5', reasoningEffort: 'low', reasoningEnabled: false, contextWindow: 1000000 }),
    ]);
  });

  it('uses the configured production request settings', () => {
    expect(generationSettings(getModelById('openai-gpt-6-luna')!)).toEqual({ structuredOutputMode: 'json-schema', serviceTier: 'flex', reasoningEffort: 'none', maxTokens: 3500, timeout: 30000 });
    expect(generationSettings(getModelById('anthropic-claude-haiku-5.5')!)).toEqual({ structuredOutputMode: 'json-schema', serviceTier: undefined, reasoningEffort: 'low', reasoningEnabled: false, maxTokens: 3500, timeout: 30000 });
  });

  it('makes all models available to every tier', () => {
    for (const tier of ['free', 'plus', 'premium'] as const) {
      expect(getModelsByTier(tier).map((model) => model.id)).toEqual([
        'open-router-free',
        'qwen-qwen3.8-flash',
        'openai-gpt-6-luna',
        'anthropic-claude-haiku-5.5',
      ]);
    }
  });

  it('exposes all models only through OpenRouter', () => {
    expect(getModelsByProvider('openrouter')).toHaveLength(4);
    expect(getModelsByProvider('gemini')).toHaveLength(0);
    expect(getModelById('gemini-flash')).toBeNull();
  });

  it('resolves retired public model IDs to their successors', () => {
    expect(getModelById('openai-gpt-5-nano')?.id).toBe('openai-gpt-6-luna');
    expect(getModelById('qwen-qwen3-30b-a3b-instruct-2507')?.id).toBe('qwen-qwen3.8-flash');
  });
});
