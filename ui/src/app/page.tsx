"use client";

import Link from "next/link";
import { useLocale } from "@/context/LocaleContext";
import { formatMessage } from "@/lib/i18n";
import { ArrowRight, Bot, Layers3, SlidersHorizontal, Cpu } from "lucide-react";

const exampleScores = [
  { model: "GPT-6 Luna", percentage: 88 },
  { model: "Qwen3.8 Flash", percentage: 76 },
  { model: "OpenRouter Free", percentage: 62 },
];

function PreferenceRow({ model, percentage, text, compact = false }: {
  model: string;
  percentage: number;
  text?: string;
  compact?: boolean;
}) {
  const { messages: { assistant }, percent } = useLocale();
  const chosen = percentage === 88;
  return (
    <div className={chosen
      ? "rounded-xl border border-violet-border bg-violet-surface/65 p-4"
      : "rounded-xl border border-border bg-surface p-4"}>
      <div className="flex items-center justify-between gap-3 text-sm">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {chosen && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">{assistant.selectedByJev}</span>}
          <span className={chosen ? "font-medium text-foreground" : "text-muted-foreground"}>{model}</span>
        </div>
        <span className={chosen ? "font-medium text-primary" : "text-tertiary"}>{formatMessage(assistant.jevScore, { score: percent(percentage / 100) })}</span>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-border-strong">
        <div className={chosen ? "h-full rounded-full bg-primary" : "h-full rounded-full bg-tertiary/40"} style={{ width: percentage + "%" }} />
      </div>
      {!compact && text && <p className="mt-3 text-sm leading-6 text-muted-foreground">{text}</p>}
    </div>
  );
}

export default function Home() {
  const { messages, number } = useLocale();
  const { home } = messages;
  const workflow = messages.workflows["Formal Email"];
  const capabilities = [
    { title: home.reusable, body: formatMessage(home.reusableBody, { workflow }), icon: Layers3 },
    { title: home.multipleModels, body: home.multipleModelsBody, icon: Cpu },
    { title: home.specialized, body: home.specializedBody, icon: Bot },
    { title: home.transformations, body: home.transformationsBody, icon: SlidersHorizontal },
  ];

  return (
    <div>
      <section className="content-grid grid items-center gap-10 py-20 lg:grid-cols-[1.08fr_1fr] lg:gap-12 lg:py-24">
        <div>
          <span className="inline-flex rounded-full border border-border-strong bg-card px-3 py-1 text-xs font-medium text-muted-foreground">AI Text Enhancer</span>
          <h1 className="mt-7 max-w-[630px] text-[clamp(2rem,4vw,3.375rem)] font-semibold leading-[1.1] tracking-tight">
            {home.title}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            {home.intro}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/text-ai-assistants" className="inline-flex items-center gap-3 rounded-lg bg-primary px-5 py-3 font-medium text-white transition-colors hover:bg-primary-hover">
              {home.tryApp} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <span className="text-sm text-tertiary">{home.signup}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-border-strong bg-card p-5" aria-label={home.preview}>
          <div className="flex items-center justify-between gap-3 border-b border-border pb-4 text-sm text-muted-foreground">
            <span>{formatMessage(home.previewTitle, { workflow, count: number(exampleScores.length) })}</span>
            <span className="rounded-full bg-surface-hover px-2.5 py-1 text-xs">Jev</span>
          </div>
          <p className="mb-3 mt-5 text-xs font-semibold uppercase tracking-wider text-tertiary">{home.evaluated}</p>
          <div className="space-y-2.5">{exampleScores.map((example) => <PreferenceRow key={example.model} {...example} compact />)}</div>
          <p className="mt-4 text-xs text-tertiary">{home.previewNote}</p>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="content-grid grid items-center gap-10 py-18 md:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{home.keepSetup}</h2>
            <p className="mt-4 max-w-lg text-base leading-7 text-muted-foreground">
              {home.keepSetupBody}
            </p>
          </div>
          <div className="rounded-2xl border border-border-strong bg-card p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-tertiary">{home.reExplain}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {home.factors.map((item) =>
                <span key={item} className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-sm text-muted-foreground">{item}</span>
              )}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-5 text-sm text-muted-foreground">
              <span className="rounded-full bg-violet-surface px-3 py-1 font-medium text-primary">{home.withWorkflow}</span>
              <span>{home.savedSetup}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="content-grid py-18">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">{home.capabilities}</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{home.capabilitiesTitle}</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {capabilities.map(({ title, body, icon: Icon }) => (
              <article key={title} className="rounded-2xl border border-border-strong bg-card p-6">
                <span className="flex size-9 items-center justify-center rounded-lg bg-violet-surface text-primary"><Icon className="size-4" aria-hidden="true" /></span>
                <h3 className="mt-5 text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
          <article className="mt-4 rounded-2xl border border-violet-border bg-violet-surface/65 p-6">
            <h3 className="text-base font-semibold">{home.avoidSymbols}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {home.avoidSymbolsBody}
            </p>
          </article>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="content-grid grid items-center gap-10 py-20 md:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">{home.compare}</p>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">{home.resultsTitle}</h2>
            <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground">
              {home.resultsBody}
            </p>
            <Link href="/text-ai-assistants" className="mt-6 inline-flex items-center gap-2 font-medium text-primary hover:text-primary-hover">
              {home.tryWorkflow} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="space-y-2.5 rounded-2xl border border-border-strong bg-card p-5" aria-label={home.examplesLabel}>
            {exampleScores.map((example, index) => <PreferenceRow key={example.model} {...example} text={home.examples[index]} />)}
            <p className="pt-1 text-xs text-tertiary">{home.examplesNote}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
