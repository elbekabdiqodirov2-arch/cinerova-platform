import { useState } from "react";
import { Film } from "lucide-react";

interface MoviePosterProps {
  posterUrl?: string;
  title: string;
  code: string;
  className?: string;
}

export function MoviePoster({
  posterUrl,
  title,
  code,
  className = "",
}: MoviePosterProps) {
  const [hasError, setHasError] = useState(false);

  if (!posterUrl || hasError) {
    return (
      <div
        className={`relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 p-4 text-slate-100 select-none ${className}`}
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-300">
            {code}
          </span>
          <Film className="h-4 w-4 text-slate-400" />
        </div>
        <div>
          <p className="font-display text-sm font-bold leading-snug text-white line-clamp-2">
            {title}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-slate-900 ${className}`}>
      <img
        src={posterUrl}
        alt={`${title} film afishasi`}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
