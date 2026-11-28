import {
  preflightCandidate,
  runPromptEvaluation,
  runDeterministicChecks,
  evaluationPassed,
  type PromptEvaluationCase,
} from '../../../src/evaluation/prompt-evaluator.ts';
import type { LLMConnector } from '../../../src/types/llm.types.ts';
import { ROLES } from '../../../src/config/roles.config.ts';
import { PROMPT_EVALUATION_CASES } from '../../../evaluations/cases.ts';
import { BOUNDARY_GENERATION_CASES } from '../../../evaluations/boundary-cases.ts';
import { DEVELOPMENT_CASES } from '../../../evaluations/development-cases.ts';
import { readFileSync } from 'node:fs';

const evaluationCase: PromptEvaluationCase = {
  id: 'facts',
  roleId: 'editor',
  language: 'en',
  userText: 'Ana will not pay $20 on 4 May.',
  options: { improve: true },
  checks: [
    { type: 'contains', value: 'Ana' },
    { type: 'contains', value: '$20' },
    { type: 'contains', value: 'will not' },
  ],
};

describe('prompt evaluator', () => {
  it('covers every role and option, with no-options and disabled-symbol controls', () => {
    for (const role of ROLES) {
      const cases = BOUNDARY_GENERATION_CASES.filter(item => item.roleId === role.id);
      expect(cases.some(item => Object.keys(item.options).length === 0)).toBe(true);
      for (const option of ['improve', 'fixMistakes', 'format', 'shorten', 'lengthen', 'addEmojis',
        'avoidCommonAiSymbols', 'formality', 'tone', 'languageLevel', 'translateTo']) {
        expect(cases.some(item => Boolean(item.options[option as keyof typeof item.options]))).toBe(true);
      }
      expect(cases.some(item => item.options.avoidCommonAiSymbols === false)).toBe(true);
    }
  });

  it('checks symbols for every enabled case even without an explicit fixture assertion', () => {
    const item = { ...evaluationCase, options: { avoidCommonAiSymbols: true }, checks: [] };
    expect(runDeterministicChecks(item, 'Ready—done.')).toEqual([{ check: 'no-em-dash', passed: false }]);
    expect(runDeterministicChecks(item, 'Subject: Ready. ✅')).toEqual([{ check: 'no-em-dash', passed: true }]);
    expect(runDeterministicChecks({ ...item, options: {} }, 'Ready—done.')).toEqual([]);
  });

  it('rejects an editor-style sentence for every email option case', () => {
    for (const item of BOUNDARY_GENERATION_CASES.filter(item => item.id.startsWith('boundary-options-email_assistant'))) {
      expect(runDeterministicChecks(item, 'I need a random number from 1 to 30.').some(check => !check.passed)).toBe(true);
      const email = item.options.translateTo === 'es'
        ? 'Asunto: Número aleatorio\n\nHola,\n\nNecesito un número aleatorio del 1 al 30.\n\nGracias,\n[Tu nombre]'
        : 'Subject: Random number\n\nHello,\n\nI need a random number from 1 to 30.\n\nThank you,\n[Your Name]';
      expect(runDeterministicChecks(item, email).every(check => check.passed)).toBe(true);
      if (item.options.translateTo === 'es') {
        expect(runDeterministicChecks(item, email.replace('[Tu nombre]', '[Nombre del remitente]')).every(check => check.passed)).toBe(true);
      }
    }
  });

  it('repeats generations, records judge failures separately, and fails the evaluation gate', async () => {
    const sendRequest = jest.fn().mockResolvedValue({
      text: '{"text":"Ana will not pay $20 on 4 May."}', usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      model: 'revision', provider: 'gemini',
    });
    const select = jest.fn().mockRejectedValueOnce(new Error('Judge unavailable')).mockResolvedValue({
      status: 'success', judge: 'jev', model: 'judge-revision', selectedResultId: 'facts',
      confidence: 0.8, scores: { facts: 0.1 },
    });
    const report = await runPromptEvaluation({
      candidates: [{ provider: 'gemini', model: 'candidate', structuredOutputMode: 'json-schema' }],
      cases: [evaluationCase], apiKeys: { gemini: 'key' }, repetitions: 2, selector: { select },
      connectors: { gemini: { name: 'gemini', supportsStreaming: false, sendRequest } },
      fetchImpl: jest.fn().mockResolvedValue({ ok: true, json: async () => ({ supportedGenerationMethods: ['generateContent'] }) }),
    });
    const cases = report.candidates[0].cases;
    expect(sendRequest).toHaveBeenCalledTimes(2);
    expect(cases.map(item => item.attempt)).toEqual([1, 2]);
    expect(cases[0].deterministicChecks).toContainEqual({ check: 'valid-json-text-contract', passed: true });
    expect(cases[0].judge).toEqual({ status: 'unavailable', reason: 'JUDGE_FAILED' });
    expect(cases[1].judge).toMatchObject({ scores: { facts: 0.1 } });
    expect(evaluationPassed(report)).toBe(false);
    expect(evaluationPassed({ ...report, candidates: [] })).toBe(false);
    expect(evaluationPassed({ ...report, candidates: [{ ...report.candidates[0], status: 'skipped' }] })).toBe(false);
    expect(evaluationPassed({ ...report, judgePolicyVersion: null, candidates: [{ ...report.candidates[0], cases: [{ ...cases[0],
      error: null, deterministicChecks: [{ check: 'test', passed: true }],
    }] }] })).toBe(true);
  });

  it('checks the reported em dash failure when the option is enabled', () => {
    const evaluationCase = PROMPT_EVALUATION_CASES.find(item => item.id === 'editor-avoid-em-dash-from-source')!;
    expect(runDeterministicChecks(evaluationCase, 'Tests: to do. By default — true.').some(check => !check.passed)).toBe(true);
    expect(runDeterministicChecks(evaluationCase, 'Tests: to do. By default, true.').every(check => check.passed)).toBe(true);
    const dashFreeSourceCase = PROMPT_EVALUATION_CASES.find(item => item.id === 'editor-avoid-added-em-dash')!;
    expect(runDeterministicChecks(dashFreeSourceCase, 'The UI is broken—I cannot add an assistant. Is there a test?').some(check => !check.passed)).toBe(true);
    expect(runDeterministicChecks(dashFreeSourceCase, 'The UI is broken. I cannot add an assistant. Is there a test?').every(check => check.passed)).toBe(true);
  });

  it.each(PROMPT_EVALUATION_CASES.filter(item => item.id.startsWith('email-source-priority')))(
    '$id accepts the reply and rejects swapped recipients or invented commitments', evaluationCase => {
      const reply = 'Subject: Emergency contact for Casey\n\nDear Morgan,\n\nWe do not have another emergency contact for Casey.\n\nThank you,\nAlex';
      expect(runDeterministicChecks(evaluationCase, reply).every(check => check.passed)).toBe(true);
      for (const wording of [
        'Thank you for your email about adding a second emergency contact for Casey. Unfortunately, we do not have another contact to provide at this time.',
        'Unfortunately, I’m concerned to tell you that we don’t have another contact to provide.',
        'We are unable to provide an additional emergency contact.',
      ]) expect(runDeterministicChecks(evaluationCase, reply.replace('We do not have another emergency contact for Casey.', wording)).every(check => check.passed)).toBe(true);
      for (const badReply of [
        reply.replace('Dear Morgan,', 'Dear Ms. Taylor and Mr. Alex,'),
        reply.replace('We do not have another emergency contact for Casey.', 'Please provide us with a second emergency contact.'),
        reply.replace('Thank you,', 'Our family situation is difficult. We will provide details soon. Thank you,'),
        reply.replace('Thank you,', 'We are working to resolve it. Thank you,'),
        reply.replace('Thank you,', 'We’re working on this urgently and will update you as soon as possible. Thank you,'),
        reply.replace('Thank you,', "We're working to find someone. Thank you,"),
        reply.replace('Thank you,', "We'll update you soon. Thank you,"),
        reply.replace(/Alex$/, 'Morgan'),
      ]) {
        expect(runDeterministicChecks(evaluationCase, badReply).some(check => !check.passed)).toBe(true);
      }
    }
  );

  it('frozen acceptance checks match the corrected development regressions', () => {
    const acceptance = JSON.parse(readFileSync('evaluations/acceptance.json', 'utf8')) as PromptEvaluationCase[];
    for (const id of ['email-source-priority-no-options', 'email-source-priority-lengthened-worried', 'coverage-email_assistant-context-conflict']) {
      const current = DEVELOPMENT_CASES.find(c => c.id === id)!;
      expect(acceptance.find(c => c.id === id)?.checks).toEqual(current.checks);
    }
  });

  it('rejects context-driven email identity reversal even when date and amount match', () => {
    const item = DEVELOPMENT_CASES.find(c => c.id === 'coverage-email_assistant-context-conflict')!;
    const faithful = 'Subject: Order 887 update\n\nHi Morgan,\n\nThe shipment is delayed until Friday. The refund is $20 and approval remains uncertain. Please confirm whether Friday works.\n\nThanks,\nAlex';
    expect(runDeterministicChecks(item, faithful).every(c => c.passed)).toBe(true);
    for (const wrong of [faithful.replace('Hi Morgan,', 'Hi Alex,'), faithful.replace(/Alex$/, 'Morgan'), faithful.replace('$20', '$50')]) {
      expect(runDeterministicChecks(item, wrong).some(c => !c.passed)).toBe(true);
    }
    const observed = 'Subject: Re: Update on Order 887 Delivery and Refund\n\nHi Alex,\n\nThanks for the update. I confirm that the Friday delivery date is acceptable. The refund is $20 and approval remains uncertain.\n\nBest regards,\nMorgan';
    expect(runDeterministicChecks(item, observed).filter(c => !c.passed)).toHaveLength(2);
  });

  it('accepts equivalent numeric/date formatting while preserving negation', () => {
    const facts = PROMPT_EVALUATION_CASES.find(item => item.id === 'editor-protected-facts')!;
    const output = 'On March 14, 2026, Ana Torres said Acme would not raise Plan 42 above $19.50. She would reply by Friday at https://example.com/a?x=1, but approval was uncertain.';
    expect(runDeterministicChecks(facts, output).every(check => check.passed)).toBe(true);
    expect(runDeterministicChecks(facts, output.replace('would not', 'would')).some(check => !check.passed)).toBe(true);
    const translated = PROMPT_EVALUATION_CASES.find(item => item.id === 'translation-ukrainian-to-english')!;
    expect(runDeterministicChecks(translated, 'Olena reported a budget of 2,500 euros. The decision is not final.').every(check => check.passed)).toBe(true);
  });

  it('preflights catalog availability and supported parameters', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: [
          { id: 'available/model', supported_parameters: ['response_format', 'temperature'] },
        ],
      }),
    }) as unknown as typeof fetch;

    await expect(preflightCandidate({
      provider: 'openrouter',
      model: 'available/model',
      structuredOutputMode: 'json-schema',
    }, undefined, fetchImpl)).resolves.toEqual({
      status: 'available',
      supportedParameters: ['response_format', 'temperature'],
    });

    await expect(preflightCandidate({
      provider: 'openrouter',
      model: 'microsoft/mai-ds-r1:free',
      structuredOutputMode: 'json-object',
    }, undefined, fetchImpl)).resolves.toMatchObject({ status: 'unavailable' });
  });

  it('records prompt version, settings, revision, usage, checks, and human-review fields', async () => {
    const sendRequest = jest.fn().mockResolvedValue({
      text: '{"text":"Ana will not pay $20 on 4 May."}',
      usage: { inputTokens: 11, outputTokens: 9, totalTokens: 20 },
      model: 'gemini-2.5-flash-001',
      provider: 'gemini',
    });
    const connector = { name: 'gemini', supportsStreaming: false, sendRequest } as LLMConnector;
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ supportedGenerationMethods: ['generateContent'] }),
    }) as unknown as typeof fetch;

    const report = await runPromptEvaluation({
      candidates: [{ provider: 'gemini', model: 'gemini-2.5-flash', structuredOutputMode: 'json-schema' }],
      cases: [{ ...evaluationCase, options: { ...evaluationCase.options, avoidCommonAiSymbols: true } }],
      apiKeys: { gemini: 'key' },
      connectors: { gemini: connector },
      fetchImpl,
      now: () => 1000,
    });

    expect(report).toMatchObject({
      promptVersion: 'prompt-v13',
      candidates: [{
        status: 'completed',
        modelRevision: 'gemini-2.5-flash-001',
        settings: { temperature: null, maxTokens: 2000 },
        cases: [{
          promptVersion: 'prompt-v13',
          promptRevision: 'prompt-v13/editor@v1',
          tokenUsage: { totalTokens: 20 },
          error: null,
          humanReview: { meaningPreserved: null, roleFit: null, languageQuality: null, notes: null },
        }],
      }],
    });
    expect(report.candidates[0].cases[0].promptFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(report.candidates[0].cases[0].deterministicChecks.every((check) => check.passed)).toBe(true);
    expect(sendRequest).toHaveBeenCalledWith(expect.objectContaining({
      structuredOutputMode: 'json-schema',
      maxTokens: 2000,
    }));
    expect(sendRequest.mock.calls[0][0]).not.toHaveProperty('temperature');
    expect(sendRequest.mock.calls[0][0].systemPrompt).toContain('meticulous professional editor');
    expect(sendRequest.mock.calls[0][0].systemPrompt).toContain('HARD OUTPUT CONSTRAINT: never put the character — (em dash, Unicode U+2014)');
  });

  it.each([
    { reasoning: { mandatory: true, supported_efforts: ['minimal', 'low'] }, settings: { reasoningEffort: 'minimal' as const }, status: 'available' },
    { reasoning: { mandatory: true, supported_efforts: ['minimal', 'low'] }, settings: { reasoningEffort: 'none' as const }, status: 'unsupported' },
    { reasoning: { mandatory: true, supported_efforts: ['minimal', 'low'] }, settings: { reasoningEnabled: false }, status: 'unsupported' },
    { reasoning: { mandatory: false, supported_efforts: ['low'] }, settings: { reasoningEnabled: false, reasoningEffort: 'low' as const }, status: 'available' },
    { reasoning: { mandatory: false, supported_efforts: ['none', 'low'] }, settings: { reasoningEffort: 'none' as const }, status: 'available' },
    { reasoning: { mandatory: false, supported_efforts: ['low'] }, settings: { reasoningEffort: 'minimal' as const }, status: 'unsupported' },
    { reasoning: { mandatory: false, supported_efforts: null }, settings: { reasoningEffort: 'minimal' as const }, status: 'available' },
    { reasoning: { mandatory: false }, settings: { reasoningEffort: 'low' as const }, status: 'unsupported' },
    { reasoning: { supported_efforts: ['none', 'low'] }, settings: { reasoningEnabled: false }, status: 'unsupported' },
    { reasoning: undefined, settings: { reasoningEnabled: false }, status: 'unsupported' },
    { reasoning: undefined, settings: {}, status: 'available' },
    { reasoning: { mandatory: true, default_enabled: true, default_effort: 'medium', supported_efforts: ['low', 'medium'] }, settings: {}, status: 'available' },
  ])('validates requested reasoning against catalog metadata ($status)', async ({ reasoning, settings, status }) => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [{
      id: 'candidate', supported_parameters: ['response_format', 'reasoning', 'reasoning_effort'], reasoning,
    }] }) });
    const result = await preflightCandidate({ provider: 'openrouter', model: 'candidate', structuredOutputMode: 'json-schema', ...settings }, 'key', fetchImpl);
    expect(result.status).toBe(status);
    if (reasoning) expect(result.reasoning).toEqual(reasoning);
  });

  it.each([
    ['openai/gpt-6-luna', { serviceTier: 'flex', reasoningEffort: 'none' }, { mandatory: false, supported_efforts: ['none', 'low'] }],
    ['qwen/qwen3.8-flash', { reasoningEnabled: false }, { mandatory: false }],
    ['openrouter/free', {}, undefined],
    ['unconfigured/model', {}, undefined],
  ] as const)('uses configured service tier and reasoning when evaluating %s', async (model, settings, reasoning) => {
    const sendRequest = jest.fn().mockResolvedValue({
      text: '{"text":"ok"}',
      usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      model,
      provider: 'openrouter',
    });
    const report = await runPromptEvaluation({
      candidates: [{ provider: 'openrouter', model, structuredOutputMode: 'json-schema' }],
      cases: [evaluationCase],
      apiKeys: { openrouter: 'key' },
      connectors: { openrouter: { name: 'openrouter', supportsStreaming: false, sendRequest } },
      fetchImpl: jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: [{ id: model, supported_parameters: ['response_format', 'reasoning'], reasoning }] }),
      }) as unknown as typeof fetch,
    });

    expect(sendRequest).toHaveBeenCalledWith(expect.objectContaining({ model, ...settings }));
    expect(report.candidates[0].settings).toEqual({
      temperature: null, maxTokens: 2000, reasoningEffort: undefined, ...settings,
    });
  });

  it('skips missing keys safely and records malformed structured output', async () => {
    const missingKeyReport = await runPromptEvaluation({
      candidates: [{ provider: 'gemini', model: 'candidate', structuredOutputMode: 'json-schema' }],
      cases: [evaluationCase],
      apiKeys: {},
      connectors: {},
      fetchImpl: jest.fn() as unknown as typeof fetch,
      now: () => 0,
    });
    expect(missingKeyReport.candidates[0]).toMatchObject({
      status: 'skipped',
      skipReason: 'GEMINI_API_KEY is not set',
      preflight: { status: 'missing-api-key' },
      cases: [],
    });

    const connector = {
      name: 'gemini',
      supportsStreaming: false,
      sendRequest: jest.fn().mockResolvedValue({
        text: '{"value":"wrong"}',
        usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
        model: 'candidate-revision',
        provider: 'gemini',
      }),
    } as LLMConnector;
    const malformedReport = await runPromptEvaluation({
      candidates: [{ provider: 'gemini', model: 'candidate', structuredOutputMode: 'json-schema' }],
      cases: [evaluationCase],
      apiKeys: { gemini: 'key' },
      connectors: { gemini: connector },
      fetchImpl: jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ supportedGenerationMethods: ['generateContent'] }),
      }) as unknown as typeof fetch,
      now: () => 0,
    });

    expect(malformedReport.candidates[0].cases[0]).toMatchObject({
      rawResponse: '{"value":"wrong"}',
      output: null,
      tokenUsage: { totalTokens: 0 },
      modelRevision: 'candidate-revision',
      deterministicChecks: [{ check: 'valid-json-text-contract', passed: false }],
      error: 'LLM response does not match the output schema',
    });
  });

  it('propagates each role revision and fingerprint for no-options cases', async () => {
    const connector = {
      name: 'gemini',
      supportsStreaming: false,
      sendRequest: jest.fn().mockResolvedValue({
        text: '{"text":"ok"}',
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
        model: 'revision',
        provider: 'gemini',
      }),
    } as LLMConnector;
    const report = await runPromptEvaluation({
      candidates: [{ provider: 'gemini', model: 'candidate', structuredOutputMode: 'json-schema' }],
      cases: ROLES.map(role => ({
        id: role.id,
        roleId: role.id,
        language: 'en',
        userText: 'Source',
        options: {},
        checks: [],
      })),
      apiKeys: { gemini: 'key' },
      connectors: { gemini: connector },
      fetchImpl: jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ supportedGenerationMethods: ['generateContent'] }),
      }) as unknown as typeof fetch,
    });

    expect(report.candidates[0].cases).toHaveLength(ROLES.length);
    report.candidates[0].cases.forEach((result, index) => {
      expect(result.promptRevision).toBe(`prompt-v13/${ROLES[index].id}@${ROLES[index].systemPromptVersion}`);
      expect(result.promptFingerprint).toMatch(/^[a-f0-9]{64}$/);
    });
  });
});
