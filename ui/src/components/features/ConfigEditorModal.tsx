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
  TOOLTIP_TEXTS,
  getAiRoleLabel,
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
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label htmlFor={name} className="text-sm font-medium">{label}</label>
        <InfoTooltip text={tooltip} />
      </div>
      <select id={name} name={name} value={value ?? mixed} onChange={e => onChange(e.target.value)}
        className="w-full min-w-0 rounded-xl border border-border-strong bg-input px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none">
        {hasMixedValues && <option value={mixed}>Mixed · keep individual settings</option>}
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
  const [addError, setAddError] = useState("");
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
  const countLabel = `${assistantCount} assistant${assistantCount === 1 ? "" : "s"}`;
  const saveLabel = props.mode === "bulk" ? `Apply to ${countLabel}`
    : props.mode === "add" ? (assistantCount < 2 ? "Add assistant" : `Add ${countLabel}`) : "Save changes";
  const title = props.mode === "bulk" ? "Edit all assistants"
    : props.mode === "add" ? "Add assistants" : getAiRoleLabel(props.configData.aiRoleId);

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
        setAddError("These models could not be added. Check the available models and the workflow limit.");
        return;
      }
    }
    props.onClose();
  };

  const translation = option("translateTo");
  const levelTooltip = translation === undefined ? TOOLTIP_TEXTS.level : translation
    ? "Adjusts the complexity of the translated language." : "Adjusts the complexity of the original language.";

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
          {props.mode === "edit" && <span className="text-sm text-tertiary">Edit assistant</span>}
          <SheetTitle ref={titleRef} tabIndex={-1} className="pr-6 text-2xl font-semibold tracking-tight">{title}</SheetTitle>
          <SheetDescription className={props.mode === "edit" ? "sr-only" : "pr-5 text-sm leading-5 text-muted-foreground"}>
            {props.mode === "bulk" ? `Each change applies to all ${countLabel}, including those turned off.`
              : props.mode === "add" ? "Choose models to compare. Each gets its own assistant with the settings below."
              : "Configure the model, role, actions, style, and language for this assistant."}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-6 sm:px-8">
          {props.mode === "add" && (
            <fieldset aria-describedby="model-slot-count">
              <legend className={sectionTitle}>Models</legend>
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
                          setAddError("");
                          if (singleSlot) setSelectedModels([value]);
                          else if (event.target.checked) setSelectedModels(current => [...current, value]);
                          else setSelectedModels(current => current.filter(item => item !== value));
                        }} />
                      {MODEL_NAMES[value]}{!available && " (Unavailable)"}
                    </label>
                  );
                })}
              </div>
              <p id="model-slot-count" aria-live="polite" className="mt-2 text-xs text-muted-foreground">
                {selectedModels.length} selected · {props.remainingSlots} {props.remainingSlots === 1 ? "slot" : "slots"} available
              </p>
            </fieldset>
          )}

          <section>
            {props.mode === "edit" && <h3 className={sectionTitle}>Base setup</h3>}
            <div className={props.mode === "edit" ? fieldGrid : ""}>
              {props.mode === "edit" && (
                <SelectField name="model" label="Model" tooltip={TOOLTIP_TEXTS.model} value={model} onChange={setModel}>
                  {AVAILABLE_MODELS.map(value => (
                    <option key={value} value={value} disabled={!tierLimits.availableModels.includes(value)}>
                      {MODEL_NAMES[value]}{!tierLimits.availableModels.includes(value) && " (Unavailable)"}
                    </option>
                  ))}
                </SelectField>
              )}
              <SelectField name="aiRoleId" label="AI role" tooltip={TOOLTIP_TEXTS.aiRole} value={role}
                hasMixedValues={initialRole === undefined} onChange={value => setRoleChange(value === mixed || value === initialRole ? undefined : value as AiRoleId)}>
                {AVAILABLE_AI_ROLES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </SelectField>
            </div>
          </section>

          <fieldset>
            <legend className={sectionTitle}>Actions</legend>
            {props.mode === "bulk" && Object.keys(OPTIONS_CHECKBOXES).some(name => originalOption(name) === undefined) && (
              <p className="mb-3 text-xs text-muted-foreground">A dash means assistants use different settings.</p>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {Object.entries(OPTIONS_CHECKBOXES).map(([name, label]) => {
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
                      <button type="button" aria-label={`Restore individual settings for ${label}`} className="text-xs underline"
                        onClick={() => changeOption(name, undefined)}>Reset</button>
                    )}
                    <InfoTooltip text={TOOLTIP_TEXTS[name as keyof typeof OPTIONS_CHECKBOXES]} />
                  </div>
                );
              })}
            </div>
          </fieldset>

          <section>
            <h3 className={sectionTitle}>Writing style</h3>
            <div className={fieldGrid}>
              {selectOption("formality", "Formality", TOOLTIP_TEXTS.formality,
                FORMALITY.map(value => <option key={value}>{value}</option>))}
              {selectOption("tone", "Tone", TOOLTIP_TEXTS.tone,
                TONES.map(value => <option key={value}>{value}</option>))}
            </div>
          </section>

          <section>
            <h3 className={sectionTitle}>Language</h3>
            <div className={fieldGrid}>
              {selectOption("languageLevel", "Level", levelTooltip,
                LANGUAGE_LEVELS.map(item => <option key={item.value} value={item.value}>{item.label}</option>))}
              {selectOption("translateTo", "Translate to", TOOLTIP_TEXTS.translateTo,
                LANGUAGES.map(item => <option key={item.code} value={item.code}>{item.name}</option>))}
            </div>
          </section>
        </div>

        <SheetFooter className="shrink-0 border-t border-border bg-card px-6 py-4 sm:px-8">
          {addError && <p role="alert" className="text-sm text-destructive">{addError}</p>}
          <div className="flex w-full justify-end gap-3">
            <Button onClick={props.onClose} variant="secondary" type="button" title="Discard changes and close editor"
              className="h-10 cursor-pointer border border-border-strong bg-surface px-4 text-foreground hover:bg-surface-hover">
              Cancel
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
