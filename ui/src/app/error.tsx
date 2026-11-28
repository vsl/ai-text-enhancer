'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/context/LocaleContext';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { messages: { shared } } = useLocale();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4 px-4">
      <h2 className="text-2xl font-bold text-center">{shared.errorHeading}</h2>
      <p className="text-muted-foreground text-center max-w-md">{shared.errorDescription}</p>
      <Button onClick={reset}>{shared.retry}</Button>
    </div>
  );
}
