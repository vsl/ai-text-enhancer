import { AVAILABLE_AI_ROLES, DEFAULT_WORKFLOW_NAMES, FORMALITY, LANGUAGES, LANGUAGE_LEVELS, TONES } from '@/lib/constants';
import { dictionaries, formatMessage, isLocale, workflowLabel } from '@/lib/i18n';

const pluralCategories = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);

function expectMatchingMessages(english: unknown, translated: unknown) {
  if (typeof english === 'string') {
    expect(typeof translated).toBe('string');
    expect((translated as string).trim()).not.toBe('');
    const tokens = (value: string) => (value.match(/\{\w+\}/g) ?? []).sort();
    expect(tokens(translated as string)).toEqual(tokens(english));
    return;
  }

  if (Array.isArray(english)) {
    expect(translated).toHaveLength(english.length);
  }

  const source = english as Record<string, unknown>;
  const target = translated as Record<string, unknown>;
  if ('other' in source) {
    expect(target).toHaveProperty('other');
    for (const [key, value] of Object.entries(target)) {
      expect(pluralCategories.has(key)).toBe(true);
      expectMatchingMessages(source[key] ?? source.other, value);
    }
    return;
  }

  expect(Object.keys(target).sort()).toEqual(Object.keys(source).sort());
  for (const key of Object.keys(source)) expectMatchingMessages(source[key], target[key]);
}

describe('interface translation dictionaries', () => {
  it.each(['uk', 'pt-PT'] as const)('covers the English messages and substitutions in %s', locale => {
    expectMatchingMessages(dictionaries.en, dictionaries[locale]);
  });

  it('covers the configuration values and built-in workflows', () => {
    expect(Object.keys(dictionaries.en.roles)).toEqual(AVAILABLE_AI_ROLES.map(role => role.id));
    expect(Object.keys(dictionaries.en.workflows)).toEqual(DEFAULT_WORKFLOW_NAMES);
    expect(Object.keys(dictionaries.en.formality)).toEqual([...FORMALITY]);
    expect(Object.keys(dictionaries.en.tones)).toEqual([...TONES]);
    expect(Object.keys(dictionaries.en.levels)).toEqual(LANGUAGE_LEVELS.map(level => level.value));
    expect(Object.keys(dictionaries.en.languages).sort()).toEqual(LANGUAGES.map(language => language.code).sort());
  });

  it('accepts only the supported locale codes and keeps arbitrary custom workflow names', () => {
    expect(['en', 'uk', 'pt-PT'].every(isLocale)).toBe(true);
    expect([null, {}, 'pt', 'pt-BR', 'constructor'].some(isLocale)).toBe(false);
    expect(workflowLabel(dictionaries.uk, 'constructor')).toBe('constructor');
    expect(workflowLabel(dictionaries.uk, 'A saved name')).toBe('A saved name');
    expect(workflowLabel(dictionaries.uk, 'Quick Fix')).toBe('Швидке редагування');
    expect(formatMessage(dictionaries['pt-PT'].workflowModal.quotedName, { name: '{count}' })).toBe('«{count}»');
  });
});
