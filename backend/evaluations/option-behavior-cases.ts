import { FORMALITY_VALUES, LANGUAGE_LEVEL_VALUES, TONE_VALUES } from '../src/config/transformation-options.config.ts';
import type { PromptEvaluationCase } from '../src/evaluation/prompt-evaluator.ts';

const weekend = 'You have great weekend too. Sory for send messag you on Friday night';
const update = 'Hi Jo, the draft is ready. We missed the first review. Please send your notes by Friday so we can finish. Thanks, Lee';
const technical = 'Hi Jo, if two edits overlap, the system keeps the first edit and rejects the second. Please retry the second edit after the first one finishes. Thanks, Lee';
const procedural = 'Hi Jo, for the review please open the draft then mark the changes and finally send the notes by Friday. The meeting is at 10:00. Thanks, Lee';
const wordy = 'Just a quick reminder to please send the completed form by Tuesday. Tuesday is the deadline for us to receive the completed form. If you have questions about the form, please ask us any questions you have.';
const symbols = 'The draft is ready—please review it by Friday.';
const baseOptions = { improve: true, fixMistakes: true, format: true, avoidCommonAiSymbols: true } as const;
type Example = Pick<PromptEvaluationCase, 'userText' | 'options' | 'expectations' | 'checks'> & { label: string };

const examples: Example[] = [
  { label: 'weekend-control', userText: weekend, options: {}, expectations: ['Keep the reciprocal wish, apology and Friday night.'], checks: [] },
  { label: 'weekend-casual', userText: weekend, options: { formality: 'Casual' }, expectations: ['Use conversational wording that sounds natural between peers.'], checks: [] },
  { label: 'weekend-cheerful', userText: weekend, options: { tone: 'Cheerful' }, expectations: ['The weekend wish sounds upbeat in the words themselves. Keep the apology sincere.'], checks: [] },
  { label: 'weekend-emoji', userText: weekend, options: { addEmojis: true }, expectations: ['Use a fitting emoji alongside the wish.'], checks: [{ type: 'matches', value: '\\p{Extended_Pictographic}', flags: 'u' }] },
  { label: 'weekend-combined', userText: weekend, options: { ...baseOptions, lengthen: true, addEmojis: true, formality: 'Casual', tone: 'Cheerful' },
    expectations: ['Write an upbeat, casual weekend wish in words, retain the reciprocal wish and apology, and expand one thought without inventing plans or reasons. The emoji should suit the wish. For email, expand the body itself.'],
    checks: [{ type: 'matches', value: '\\p{Extended_Pictographic}', flags: 'u' }, { type: 'matches', value: 'Friday', flags: 'i' }, { type: 'matches', value: 'weekend', flags: 'i' }] },
  { label: 'translate', userText: 'И тебе хороших выходных, еще раз сорри что в пятницу вечером пишу.', options: { translateTo: 'en' },
    expectations: ['Write in English and keep the reciprocal wish and repeated apology.'], checks: [{ type: 'matches', value: 'weekend', flags: 'i' }, { type: 'matches', value: '^[^\\p{Script=Cyrillic}]+$', flags: 'u' }] },
  { label: 'correct', userText: weekend, options: { fixMistakes: true }, expectations: ['Correct both misspellings and the ungrammatical apology.'], checks: [{ type: 'not-contains', value: 'Sory' }] },
  { label: 'improve', userText: procedural, options: { improve: true }, expectations: ['Clarify the sequence and the separate meeting time.'], checks: [{ type: 'contains', value: '10:00' }] },
  { label: 'format', userText: procedural, options: { format: true }, expectations: ['Visibly separate the steps and the meeting time.'], checks: [{ type: 'matches', value: '\\n' }] },
  { label: 'shorten', userText: wordy, options: { shorten: true }, expectations: ['State the deadline and offer of help once each.'], checks: [{ type: 'contains', value: 'Tuesday' }] },
  { label: 'lengthen', userText: weekend, options: { lengthen: true }, expectations: ['Expand one thought beyond a grammar correction.'], checks: [] },
  { label: 'symbols', userText: symbols, options: { avoidCommonAiSymbols: true }, expectations: ['Keep the request and deadline.'], checks: [{ type: 'not-contains', value: '—' }] },
  { label: 'update-control', userText: update, options: {}, expectations: [], checks: [] },
  ...FORMALITY_VALUES.map(formality => ({ label: 'register-' + formality, userText: update, options: { formality }, expectations: [], checks: [] })),
  ...TONE_VALUES.map(tone => ({ label: 'tone-' + tone, userText: update, options: { tone }, expectations: ['Keep the missed review, ready draft and Friday request.'], checks: [{ type: 'contains' as const, value: 'Friday' }] })),
  ...LANGUAGE_LEVEL_VALUES.map(languageLevel => ({ label: 'level-' + languageLevel, userText: technical, options: { languageLevel }, expectations: ['Keep which edit is rejected and when to retry.'], checks: [] })),
];

export const OPTION_BEHAVIOR_CASES: PromptEvaluationCase[] = ['editor', 'email_assistant'].flatMap(roleId =>
  examples.map(({ label, ...example }) => ({
    ...example, id: 'option-behavior-' + roleId + '-' + label, roleId, language: 'en', tags: ['option-behavior'],
    checks: roleId === 'editor' && (label === 'weekend-combined' || label === 'lengthen')
      ? [...example.checks, { type: 'min-length-ratio', value: 1.4 }]
      : example.checks,
  })),
);
