"use client";

import { useLocale } from "@/context/LocaleContext";

/**
 * Props for the CharacterCounter component
 */
interface CharacterCounterProps {
  /** Current number of characters in the text field */
  currentLength: number;
  /** Maximum allowed characters */
  maxLength: number;
  id: string;
}

export function CharacterCounter({
  currentLength,
  maxLength,
  id,
}: CharacterCounterProps) {
  const { number } = useLocale();
  const overLimit = currentLength > maxLength;

  return (
    <div id={id} className={`mt-1 text-right text-xs tabular-nums ${overLimit ? 'text-destructive' : 'text-tertiary'}`}>
      <span>
        {number(currentLength)} / {number(maxLength)}
      </span>
    </div>
  );
}
