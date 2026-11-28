"use client";

import { useRef, useState, type ReactNode } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { InfoTooltip } from "@/components/features/InfoTooltip";
import { useAuth } from "@/context/AuthContext";
import { useLocale } from "@/context/LocaleContext";
import { formatMessage, outputLanguageLabel } from "@/lib/i18n";
import type { AiConfig, AiRoleId, AssistantSettingsPatch, Options } from "@/lib/types";
import {
  AVAILABLE_MODELS,
  MODEL_NAMES,
  AVAILABLE_AI_ROLES,
  OPTIONS_CHECKBOXES,
  FORMALITY,
  TONES,
  LANGUAGE_LEVELS,
  LANGUAGES,
} from "@/lib/constants";

type ConfigEditorModalProps = { isOpen: boolean; onClose: () => void; onRestoreFocus?: () => void } & (
  | { mode: "edit"; configData: AiConfig; onSave: (config: AiConfig) => void }
  | {
      mode: "add";
      configData: AiConfig;
      remainingSlots: number;
      onAdd: (models: string[], settings: Pick<AiConfig, "aiRoleId" | "options">) => boolean;
    }
  | { mode: "bulk"; configs: AiConfig[]; onApply: (patch: AssistantSettingsPatch) => void }
);

const mixed = "__mixed__";
const actionNames = Object.keys(OPTIONS_CHECKBOXES) as (keyof typeof OPTIONS_CHECKBOXES)[];
const sectionTitle = "mb-3 text-xs font-semibold uppercase tracking-wider text-tertiary";
const fieldGrid = "grid grid-cols-1 gap-4 sm:grid-cols-2";
const checkboxStyle = "size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-primary";

function sharedValue<T>(configs: AiConfig[], getValue: (config: AiConfig) => T): T | undefined {
  if (!configs.length) return undefined;
  const first = getValue(configs[0]);
  return configs.every(config => getValue(config) === first) ? first : undefined;
}

interface SelectFieldProps {
  name: string;
  label: string;
  tooltip: string;
  value: string | undefined;
  hasMixedValues?: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}

function SelectField({ name, label, tooltip, value, hasMixedValues, onChange, children }: SelectFieldProps) {
  const { messages: { editor } } = useLocale();
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label htmlFor={name} className="text-sm font-medium">{label}</label>
        <InfoTooltip text={tooltip} />
      </div>
      <select id={name} name={name} value={value ?? mixed} onChange={e => onChange(e.target.value)}
        className="w-full min-w-0 rounded-xl border border-border-strong bg-input px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none">
        {hasMixedValues && <option value={mixed}>{editor.mixed}</option>}
        {children}
      </select>
    </div>
  );
}

// Mount a fresh draft for each opening, keeping in-progress changes through parent re-renders.
export function ConfigEditorModal(props: ConfigEditorModalProps) {
  if (!props.isOpen || (props.mode === "bulk" && !props.configs.length)) return null;
  return <EditorForm key={props.mode === "bulk" ? "bulk" : `${props.mode}-${props.configData.id}`} {...props} />;
}

function EditorForm(props: ConfigEditorModalProps) {
  const { tierLimits } = useAuth();
  const { messages, number, count } = useLocale();
  const { editor, shared, tooltips } = messages;
  const modelLabel = (value: string) => tierLimits.availableModels.includes(value)
    ? MODEL_NAMES[value] : formatMessage(editor.unavailable, { name: MODEL_NAMES[value] });
  const titleRef = useRef<HTMLHeadingElement>(null);
  const configs = props.mode === "bulk" ? props.configs : [props.configData];
  const [model, setModel] = useState(configs[0].model);
  const [selectedModels, setSelectedModels] = useState<string[]>(() => {
    if (props.mode !== "add" || props.remainingSlots < 1) return [];
    const first = tierLimits.availableModels.includes(props.configData.model)
      ? props.configData.model
      : AVAILABLE_MODELS.find(value => tierLimits.availableModels.includes(value));
    return first ? [first] : [];
  });
  const [roleChange, setRoleChange] = useState<AiRoleId>();
  const [optionChanges, setOptionChanges] = useState<Partial<Options>>({});
  const [addError, setAddError] = useState(false);
  const initialRole = sharedValue(configs, config => config.aiRoleId);
  const role = roleChange ?? initialRole;
  const originalOption = (name: string) => sharedValue(configs, config => config.options[name]);

  // Choosing a length direction temporarily overrides the opposite control. Reverting
  // that choice restores each assistant's previous value, including a mixed value.
  const options = { ...optionChanges };
  if (options.shorten === true) options.lengthen = false;
  if (options.lengthen === true) options.shorten = false;
  const option = (name: string) => options[name] ?? originalOption(name);

  const changeOption = (name: string, value: string | boolean | undefined) => {
    setOptionChanges(previous => {
      const next = { ...previous };
      if (value === true && (name === "shorten" || name === "lengthen")) {
        const opposite = name === "shorten" ? "lengthen" : "shorten";
        if (props.mode !== "bulk" && originalOption(opposite)) next[opposite] = false;
        else if (next[opposite] === true) delete next[opposite];
      }
      if (value === undefined || value === mixed || value === originalOption(name)) delete next[name];
      else next[name] = value;
      return next;
    });
  };

  const selectOption = (name: string, label: string, tooltip: string, children: ReactNode) => (
    <SelectField name={name} label={label} tooltip={tooltip} value={option(name) as string | undefined}
      hasMixedValues={originalOption(name) === undefined} onChange={value => changeOption(name, value)}>
      {children}
    </SelectField>
  );

  const dirty = roleChange !== undefined || Object.keys(options).length > 0 ||
    (props.mode === "edit" && model !== props.configData.model);
  const canSave = props.mode === "add"
    ? selectedModels.length > 0 && selectedModels.length <= props.remainingSlots &&
      selectedModels.every(value => tierLimits.availableModels.includes(value))
    : dirty;
  const assistantCount = props.mode === "add" ? selectedModels.length : configs.length;
  const saveLabel = props.mode === "bulk" ? count(editor.apply, assistantCount)
    : props.mode === "add" ? (assistantCount < 2 ? editor.addOne : formatMessage(editor.addMany, { count: number(assistantCount) }))
      : editor.save;
  const title = props.mode === "bulk" ? editor.editAll
    : props.mode === "add" ? messages.workspace.addAssistants
      : (messages.roles[props.configData.aiRoleId] ?? messages.roles.editor);

  const submit = () => {
    if (!canSave) return;
    if (props.mode === "bulk") {
      const patch: AssistantSettingsPatch = {};
      if (roleChange) patch.aiRoleId = roleChange;
      if (Object.keys(options).length) patch.options = options;
      props.onApply(patch);
    } else {
      const settings = {
        aiRoleId: roleChange ?? props.configData.aiRoleId,
        options: { ...props.configData.options, ...options } as Options,
      };
      if (props.mode === "edit") {
        props.onSave({ ...props.configData, ...settings, model });
      } else if (!props.onAdd(selectedModels, settings)) {
        setAddError(true);
        return;
      }
    }
    props.onClose();
  };

  const translation = option("translateTo");
  const levelTooltip = translation === undefined ? tooltips.level : translation
    ? tooltips.translatedLevel : tooltips.originalLevel;

  return (
    <Sheet open onOpenChange={open => { if (!open) props.onClose(); }}>
      <SheetContent side="right" className="w-full gap-0 border-border-strong bg-card p-0 shadow-none sm:max-w-[550px]"
        onOpenAutoFocus={event => { event.preventDefault(); titleRef.current?.focus({ preventScroll: true }); }}
        onCloseAutoFocus={event => {
          if (props.onRestoreFocus) {
            event.preventDefault();
            props.onRestoreFocus();
          }
        }}>
        <SheetHeader className="shrink-0 border-b border-border px-6 pb-5 pt-6 sm:px-8">
          {props.mode === "edit" && <span className="text-sm text-tertiary">{editor.edit}</span>}
          <SheetTitle ref={titleRef} tabIndex={-1} className="pr-6 text-2xl font-semibold tracking-tight">{title}</SheetTitle>
          <SheetDescription className={props.mode === "edit" ? "sr-only" : "pr-5 text-sm leading-5 text-muted-foreground"}>
            {props.mode === "bulk" ? count(editor.bulkDescription, assistantCount)
              : props.mode === "add" ? editor.addDescription
              : editor.editDescription}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-6 sm:px-8">
          {props.mode === "add" && (
            <fieldset aria-describedby="model-slot-count">
              <legend className={sectionTitle}>{editor.models}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {AVAILABLE_MODELS.map(value => {
                  const selected = selectedModels.includes(value);
                  const available = tierLimits.availableModels.includes(value);
                  const singleSlot = props.remainingSlots === 1 && selectedModels.length <= 1;
                  const disabled = !selected && (!available || (!singleSlot && selectedModels.length >= props.remainingSlots));
                  return (
                    <label key={value} className={`flex min-h-10 items-center gap-3 rounded-xl border px-3 py-2 text-sm ${selected ? "border-violet-border bg-violet-surface/70" : "border-border-strong bg-input"} ${disabled ? "cursor-not-allowed text-tertiary" : "cursor-pointer"}`}>
                      <input type={singleSlot ? "radio" : "checkbox"} name="models" value={value} disabled={disabled}
                        checked={selected} className={checkboxStyle} onChange={event => {
                          setAddError(false);
                          if (singleSlot) setSelectedModels([value]);
                          else if (event.target.checked) setSelectedModels(current => [...current, value]);
                          else setSelectedModels(current => current.filter(item => item !== value));
                        }} />
                      {modelLabel(value)}
                    </label>
                  );
                })}
              </div>
              <p id="model-slot-count" aria-live="polite" className="mt-2 text-xs text-muted-foreground">
                {formatMessage(editor.selected, { count: number(selectedModels.length) })} · {count(editor.slots, props.remainingSlots)}
              </p>
            </fieldset>
          )}

          <section>
            {props.mode === "edit" && <h3 className={sectionTitle}>{editor.base}</h3>}
            <div className={props.mode === "edit" ? fieldGrid : ""}>
              {props.mode === "edit" && (
                <SelectField name="model" label={editor.model} tooltip={tooltips.model} value={model} onChange={setModel}>
                  {AVAILABLE_MODELS.map(value => (
                    <option key={value} value={value} disabled={!tierLimits.availableModels.includes(value)}>
                      {modelLabel(value)}
                    </option>
                  ))}
                </SelectField>
              )}
              <SelectField name="aiRoleId" label={editor.role} tooltip={tooltips.aiRole} value={role}
                hasMixedValues={initialRole === undefined} onChange={value => setRoleChange(value === mixed || value === initialRole ? undefined : value as AiRoleId)}>
                {AVAILABLE_AI_ROLES.map(item => <option key={item.id} value={item.id}>{messages.roles[item.id]}</option>)}
              </SelectField>
            </div>
          </section>

          <fieldset>
            <legend className={sectionTitle}>{editor.actions}</legend>
            {props.mode === "bulk" && actionNames.some(name => originalOption(name) === undefined) && (
              <p className="mb-3 text-xs text-muted-foreground">{editor.mixedActions}</p>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {actionNames.map((name) => {
                const label = messages.actions[name];
                const value = option(name);
                const canReset = props.mode === "bulk" && originalOption(name) === undefined && optionChanges[name] !== undefined;
                return (
                  <div key={name} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm ${value === true ? "border-violet-border bg-violet-surface/70 text-foreground" : "border-border-strong bg-input text-muted-foreground"}`}>
                    <label className="flex flex-1 cursor-pointer items-center gap-3">
                      <input type="checkbox" name={name} checked={value === true} className={checkboxStyle}
                        ref={element => { if (element) element.indeterminate = value === undefined; }}
                        onChange={event => changeOption(name, event.target.checked)} />
                      {label}
                    </label>
                    {canReset && (
                      <button type="button" aria-label={formatMessage(editor.restore, { label })} className="text-xs underline"
                        onClick={() => changeOption(name, undefined)}>{editor.reset}</button>
                    )}
                    <InfoTooltip text={tooltips[name]} />
                  </div>
                );
              })}
            </div>
          </fieldset>

          <section>
            <h3 className={sectionTitle}>{editor.writingStyle}</h3>
            <div className={fieldGrid}>
              {selectOption("formality", editor.formality, tooltips.formality,
                FORMALITY.map(value => <option key={value} value={value}>{messages.formality[value]}</option>))}
              {selectOption("tone", editor.tone, tooltips.tone,
                TONES.map(value => <option key={value} value={value}>{messages.tones[value]}</option>))}
            </div>
          </section>

          <section>
            <h3 className={sectionTitle}>{editor.language}</h3>
            <div className={fieldGrid}>
              {selectOption("languageLevel", editor.level, levelTooltip,
                LANGUAGE_LEVELS.map(item => <option key={item.value} value={item.value}>{messages.levels[item.value as Options["languageLevel"]] ?? item.label}</option>))}
              {selectOption("translateTo", editor.translateTo, tooltips.translateTo,
                LANGUAGES.map(item => <option key={item.code} value={item.code}>{outputLanguageLabel(messages, item)}</option>))}
            </div>
          </section>
        </div>

        <SheetFooter className="shrink-0 border-t border-border bg-card px-6 py-4 sm:px-8">
          {addError && <p role="alert" className="text-sm text-destructive">{editor.addError}</p>}
          <div className="flex w-full justify-end gap-3">
            <Button onClick={props.onClose} variant="secondary" type="button" title={editor.discard}
              className="h-10 cursor-pointer border border-border-strong bg-surface px-4 text-foreground hover:bg-surface-hover">
              {shared.cancel}
            </Button>
            <Button onClick={submit} disabled={!canSave} type="button" title={saveLabel}
              className="h-10 cursor-pointer bg-primary px-4 text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50">
              {saveLabel}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
