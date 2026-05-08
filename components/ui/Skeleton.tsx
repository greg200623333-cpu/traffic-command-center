export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-white/[0.03] border border-white/5 ${className ?? ""}`}
    />
  );
}

export function CardSkeleton() {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.03] p-4 space-y-3">
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
    </div>
  );
}

export function MapSkeleton() {
  return (
    <div className="h-full w-full bg-black/60 flex items-center justify-center">
      <div className="text-center space-y-3">
        <Skeleton className="h-48 w-48 rounded-full mx-auto" />
        <Skeleton className="h-4 w-32 mx-auto" />
        <p className="text-[10px] text-tactical-text/30 font-mono animate-pulse">
          地图加载中...
        </p>
      </div>
    </div>
  );
}
