import { useEffect, useState } from 'react';

export function useObjectUrl(blob?: Blob | null): string | null {
  const [entry, setEntry] = useState<{ blob: Blob; url: string } | null>(null);

  useEffect(() => {
    if (!blob) return;
    let active = true;
    const created = URL.createObjectURL(blob);
    Promise.resolve().then(() => {
      if (active) setEntry({ blob, url: created });
    });
    return () => {
      active = false;
      URL.revokeObjectURL(created);
    };
  }, [blob]);

  if (!blob || !entry || entry.blob !== blob) return null;
  return entry.url;
}
