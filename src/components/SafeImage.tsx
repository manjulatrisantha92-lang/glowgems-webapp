import { useEffect, useState } from 'react';
import { Gem } from 'lucide-react';
import { isSafeMediaUrl } from '../lib/format';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const valid = isSafeMediaUrl(src) && !failed;

  if (!valid) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFECE6] text-[#555963] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Gem className="w-8 h-8 stroke-[1.25] mb-2 opacity-60" />
        <span className="text-xs font-medium tracking-wide px-4 text-center line-clamp-2">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
