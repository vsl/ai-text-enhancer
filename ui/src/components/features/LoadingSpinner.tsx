"use client";

import { useLocale } from "@/context/LocaleContext";

interface LoadingSpinnerProps {
  className?: string;
}

export function LoadingSpinner({ className = "" }: LoadingSpinnerProps) {
  const { messages: { shared } } = useLocale();
  return (
    <div
      className={`
        w-8 h-8 
        border-4 border-border border-t-primary
        rounded-full 
        animate-spin
        ${className}
      `}
      role="status"
      aria-label={shared.loading}
    />
  );
}
