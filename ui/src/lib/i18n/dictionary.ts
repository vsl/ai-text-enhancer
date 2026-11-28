import type { en } from './en';

export type PluralMessages = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

type Translated<T> = T extends string ? string
  : T extends PluralMessages ? PluralMessages
  : T extends string[] ? string[]
  : { [Key in keyof T]: Translated<T[Key]> };

export type Dictionary = Translated<typeof en>;
