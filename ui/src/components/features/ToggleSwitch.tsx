"use client";

import { useLocale } from "@/context/LocaleContext";
import { formatMessage } from "@/lib/i18n";

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id: string;
  assistantName?: string;
}

export function ToggleSwitch({ checked, onChange, id, assistantName }: ToggleSwitchProps) {
  const { messages: { assistant } } = useLocale();
  const name = assistantName ?? assistant.assistant;
  return (
    <label
      htmlFor={id}
      className="relative inline-block h-5 w-9 flex-shrink-0 m-0 cursor-pointer"
      title={formatMessage(checked ? assistant.disable : assistant.enable, { name })}
    >
      <input
        type="checkbox"
        id={id}
        aria-label={formatMessage(assistant.include, { name })}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0"
      />
      <span
        className={`
          pointer-events-none absolute inset-0 rounded-full
          transition-colors duration-200
          ${checked ? "bg-primary" : "bg-muted"}
          peer-focus-visible:outline-2 peer-focus-visible:outline-primary peer-focus-visible:outline-offset-2
          before:absolute before:content-[''] before:h-3.5 before:w-3.5 before:left-[3px] before:bottom-[3px]
          before:bg-white before:transition-transform before:duration-200 before:rounded-full
          ${checked ? "before:translate-x-4" : "before:translate-x-0"}
        `}
      />
    </label>
  );
}
