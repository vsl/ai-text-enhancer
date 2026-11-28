'use client';

import { Check, Copy, MoreVertical, Sparkles, WandSparkles } from 'lucide-react';
import { ToggleSwitch } from '@/components/features/ToggleSwitch';
import { ConfigSummaryTags } from '@/components/features/ConfigSummaryTags';
import { ResultTextarea } from '@/components/features/ResultTextarea';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AiConfig, Result } from '@/lib/types';
import { getAiRoleLabel, MODEL_NAMES } from '@/lib/constants';
import type { BatchSelection } from '../../../../backend/src/types/api.types';

type SuccessfulSelection = Extract<BatchSelection, { status: 'success' }>;

interface AssistantCardProps {
  config: AiConfig;
  result?: Result;
  onToggle: (id: number) => void;
  onEdit: (id: number) => void;
  onCopy: (id: number) => void;
  canDuplicate?: boolean;
  onAddModels?: (config: AiConfig) => void;
  hideSettings?: boolean;
  onRemove: (id: number) => void;
  onCopyResult: (text: string, configId: number) => void;
  onImproveVersion: (text: string) => void;
  copiedId: number | null;
  jevSelection?: SuccessfulSelection;
  featured?: boolean;
  picked?: boolean;
  onPick?: (result: Result) => void;
}

export function AssistantCard({
  config, result, onToggle, onEdit, onCopy, onRemove, canDuplicate = true, onAddModels, hideSettings = false,
  onCopyResult, onImproveVersion, copiedId, jevSelection, featured = false, picked = false, onPick,
}: AssistantCardProps) {
  const modelName = MODEL_NAMES[config.model] ?? config.model;
  const roleName = getAiRoleLabel(config.aiRoleId);
  const assistantName = `${modelName}, ${roleName}`;
  const score = result && !result.error && !result.isLoading
    ? jevSelection?.scores?.[config.id.toString()] : undefined;
  const selectedByJev = score !== undefined && jevSelection?.selectedResultId === config.id.toString();
  const percentage = score === undefined ? undefined : score > 0 && score < 0.01
    ? '<1%' : `${Math.round(score * 100)}%`;

  return (
    <li
      data-testid={`assistant-card-${config.id}`}
      aria-labelledby={`assistant-title-${config.id}`}
      className={`relative flex min-w-0 flex-col rounded-2xl border p-4 transition-colors sm:p-5 ${featured ? 'bg-violet-surface/60' : 'bg-card'} ${result?.error ? 'border-destructive/70' : selectedByJev ? 'border-violet-border' : 'border-border-strong'} ${picked ? 'ring-2 ring-emerald-400/70' : ''} ${!config.enabled ? 'opacity-60' : ''}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <div className="pt-0.5">
          <ToggleSwitch id={`toggle-${config.id}`} assistantName={assistantName} checked={config.enabled} onChange={() => onToggle(config.id)} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 id={`assistant-title-${config.id}`} className="break-words text-sm font-semibold leading-5 text-foreground">{modelName}</h3>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{roleName}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              id={`assistant-menu-${config.id}`}
              data-testid={`kebab-menu-${config.id}`}
              className="shrink-0 rounded-md p-1 text-tertiary hover:bg-surface-hover hover:text-foreground"
              aria-label={`More options for ${assistantName}`}
              title={`More options for ${modelName}`}
            >
              <MoreVertical className="size-4" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem data-testid={`edit-assistant-${config.id}`} onSelect={() => onEdit(config.id)}>Edit Assistant</DropdownMenuItem>
            {onAddModels && (
              <DropdownMenuItem disabled={!canDuplicate} onSelect={() => onAddModels(config)}>Add models with these settings</DropdownMenuItem>
            )}
            <DropdownMenuItem data-testid={`duplicate-assistant-${config.id}`} disabled={!canDuplicate} onSelect={() => onCopy(config.id)}>Duplicate Assistant</DropdownMenuItem>
            <DropdownMenuItem data-testid={`remove-assistant-${config.id}`} className="text-destructive hover:bg-destructive hover:text-white" onSelect={() => onRemove(config.id)}>Remove Assistant</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {result && (
        <div className="mt-4 border-t border-border pt-4">
          {percentage !== undefined && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {selectedByJev && (
                <span
                  data-testid={`jev-selection-${config.id}`}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/20 px-2 py-1 text-xs font-medium text-violet-300"
                  title="Selected by Jev from the successful results in this run."
                >
                  <Sparkles className="size-3" aria-hidden="true" /> Chosen by Jev
                </span>
              )}
              <span
                data-testid={`jev-score-${config.id}`}
                className="text-xs tabular-nums text-muted-foreground"
                title="Jev’s quality score on a fixed rubric from 0 to 100%, independent of other results."
              >
                Jev score {percentage}
              </span>
            </div>
          )}
          {result.isLoading ? (
            <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground" role="status" aria-label="Assistant is thinking">
              <span className="size-3 animate-pulse rounded-full bg-primary" aria-hidden="true" /> Thinking...
            </div>
          ) : result.error ? (
            <p role="alert" className="text-sm leading-6 text-destructive">{result.text}</p>
          ) : (
            <>
              <ResultTextarea value={result.text} aria-label="Generated text" aria-describedby={`assistant-title-${config.id}`} />
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {onPick && (
                  <label className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${picked ? 'border-emerald-400/50 bg-emerald-400/10 text-emerald-300' : 'border-border-strong bg-surface text-foreground hover:bg-surface-hover'}`}>
                    <input
                      type="radio"
                      name="preferred-workflow-version"
                      aria-label={`${picked ? 'Your pick' : 'Choose version'} from ${assistantName}`}
                      checked={picked}
                      onChange={() => onPick(result)}
                      className="size-3.5 accent-emerald-400"
                    />
                    {picked ? 'Your pick' : 'Choose version'}
                  </label>
                )}
                <button
                  data-testid={`improve-version-${config.id}`}
                  onClick={() => onImproveVersion(result.text)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                  title="Use this text as the next input"
                >
                  <WandSparkles className="size-3.5" aria-hidden="true" /> Use as input
                </button>
                <button
                  data-testid={`copy-result-${config.id}`}
                  onClick={() => onCopyResult(result.text, config.id)}
                  className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                  aria-label={copiedId === config.id ? 'Copied!' : 'Copy result to clipboard'}
                  title={copiedId === config.id ? 'Copied!' : 'Copy result to clipboard'}
                >
                  {copiedId === config.id ? <Check className="size-3.5 text-green-500" /> : <Copy className="size-3.5" />}
                  {copiedId === config.id ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {!hideSettings && <ConfigSummaryTags options={config.options} onClick={() => onEdit(config.id)} />}
    </li>
  );
}
