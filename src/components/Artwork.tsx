import React, {useState} from 'react';
import {Disc3} from 'lucide-react';

interface ArtworkProps {
  src?: string;
  alt: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'fill';
  spinning?: boolean;
  rounded?: string;
}

const SIZE_MAP = {
  xs: 'w-10 h-10',
  sm: 'w-12 h-12',
  md: 'w-16 h-16',
  lg: 'w-36 h-36',
  xl: 'w-64 h-64 sm:w-72 sm:h-72',
  fill: 'w-full h-full aspect-square',
};

export const Artwork: React.FC<ArtworkProps> = ({
  src,
  alt,
  className = '',
  size = 'sm',
  spinning = false,
  rounded = 'rounded-xl',
}) => {
  const [failed, setFailed] = useState(false);

  const showImg = Boolean(src) && !failed;

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-neutral-200 dark:bg-neutral-900 border border-black/5 dark:border-white/8 flex items-center justify-center ${SIZE_MAP[size]} ${rounded} ${className}`}
    >
      {showImg ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${spinning ? 'animate-spin-slow' : ''}`}
        />
      ) : (
        <div
          className={`w-full h-full flex items-center justify-center bg-gradient-to-br from-neutral-300 via-neutral-200 to-neutral-300 dark:from-neutral-800 dark:via-neutral-900 dark:to-neutral-950 ${spinning ? 'animate-spin-slow' : ''}`}
        >
          <Disc3
            className="text-neutral-500 dark:text-neutral-500"
            style={{width: '44%', height: '44%'}}
            strokeWidth={1.5}
          />
        </div>
      )}
    </div>
  );
};
