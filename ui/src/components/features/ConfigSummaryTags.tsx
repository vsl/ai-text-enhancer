"use client";

import { ShieldCheck } from "lucide-react";
import { Options } from "@/lib/types";
import { LANGUAGES } from "@/lib/constants";
import { useLocale } from "@/context/LocaleContext";
import { outputLanguageLabel } from "@/lib/i18n";

interface ConfigSummaryTagsProps {
  options: Options;
  onClick: () => void;
}

export function ConfigSummaryTags({ options, onClick }: ConfigSummaryTagsProps) {
  const { messages } = useLocale();
  const { assistant } = messages;
  const actions: string[] = [];
  if (options.improve) actions.push(messages.actions.improve);
  if (options.fixMistakes) actions.push(assistant.summaryFixMistakes);
  if (options.format) actions.push(messages.actions.format);
  if (options.shorten) actions.push(messages.actions.shorten);
  if (options.lengthen) actions.push(messages.actions.lengthen);
  if (options.addEmojis) actions.push(assistant.summaryAddEmojis);

  const style: string[] = [messages.formality[options.formality], messages.tones[options.tone]];
  if (options.languageLevel) {
    style.push(messages.levels[options.languageLevel]);
  }
  if (options.translateTo) {
    const language = LANGUAGES.find((item) => item.code === options.translateTo);
    if (language) style.push("→ " + outputLanguageLabel(messages, language));
  }

  const tags = (
    <span className="flex flex-wrap gap-1.5">
      {actions.map((tag) => (
        <span key={tag} className="rounded-md border border-border-strong bg-surface px-2 py-0.5 text-xs text-muted-foreground">{tag}</span>
      ))}
      {style.map((tag) => (
        <span key={tag} className="rounded-md bg-violet-surface px-2 py-0.5 text-xs text-primary">{tag}</span>
      ))}
      {options.avoidCommonAiSymbols && (
        <span className="inline-flex items-center gap-1 rounded-md border border-violet-border bg-violet-surface/50 px-2 py-0.5 text-xs text-primary">
          <ShieldCheck className="size-3" aria-hidden="true" />
          {assistant.avoidSymbols}
        </span>
      )}
    </span>
  );

  return (
    <button
      className="mt-4 w-full cursor-pointer rounded-md text-left focus-visible:outline-2 focus-visible:outline-primary"
      onClick={onClick}
      type="button"
      title={assistant.editTitle}
      aria-label={assistant.editConfiguration}
      aria-description={options.avoidCommonAiSymbols ? assistant.avoidSymbolsDescription : undefined}
    >
      {tags}
    </button>
  );
}
