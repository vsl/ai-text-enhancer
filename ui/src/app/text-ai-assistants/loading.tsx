'use client';

import { useLocale } from '@/context/LocaleContext';
import { LoadingSpinner } from '@/components/features/LoadingSpinner';

export default function Loading() {
  const { messages: { shared } } = useLocale();
  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4">
      <LoadingSpinner />
      <span className="sr-only">{shared.loadingWorkspaceLabel}</span>
      <p className="text-muted-foreground">{shared.loadingWorkspace}</p>
    </div>
  );
}
