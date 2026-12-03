import { useEffect, useState } from 'react';

interface ViewerAvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'stage' | 'lg';
  rank?: number;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'stage' | 'lg', string> = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  stage: 'w-12 h-12 text-base',
  lg: 'w-14 h-14 text-lg',
};

const PALETTES = [
  'bg-amber-500/20 text-amber-300 border-amber-500/30',
  'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'bg-sky-500/20 text-sky-300 border-sky-500/30',
  'bg-rose-500/20 text-rose-300 border-rose-500/30',
  'bg-orange-500/20 text-orange-300 border-orange-500/30',
];

function getInitials(name: string): string {
  const clean = name.replace(/^@/, '').trim();
  if (!clean) return 'U';
  return clean.slice(0, 2).toUpperCase();
}

function getPaletteIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 997;
  }
  return Math.abs(hash) % PALETTES.length;
}

export function ViewerAvatar({ src, name, size = 'md', rank }: ViewerAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const cleanSrc = typeof src === 'string' ? src.trim() : '';

  useEffect(() => {
    setImgError(false);
  }, [cleanSrc]);

  const ringClass =
    rank === 1
      ? 'ring-2 ring-amber-400/80'
      : rank === 2
        ? 'ring-2 ring-zinc-300/70'
        : rank === 3
          ? 'ring-2 ring-orange-400/70'
          : 'border border-white/15';

  if (cleanSrc && !imgError) {
    return (
      <img
        src={cleanSrc}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover shrink-0 bg-zinc-800 ${ringClass}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${SIZE_CLASSES[size]} rounded-full shrink-0 flex items-center justify-center font-semibold border ${PALETTES[getPaletteIndex(name)]} ${ringClass}`}
    >
      {getInitials(name)}
    </div>
  );
}
