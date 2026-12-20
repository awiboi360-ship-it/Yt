import React from 'react';

interface VideoGridSkeletonProps {
  count?: number;
}

export const VideoGridSkeleton: React.FC<VideoGridSkeletonProps> = ({ count = 8 }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="animate-pulse">
          <div className="w-full aspect-video rounded-xl bg-[#efefe9] dark:bg-[#1a1d22]" />
          <div className="mt-3 flex gap-3">
            <div className="h-9 w-9 rounded-full bg-[#efefe9] dark:bg-[#1a1d22] shrink-0" />
            <div className="flex-1 space-y-2 py-0.5">
              <div className="h-4 w-5/6 rounded bg-[#efefe9] dark:bg-[#1a1d22]" />
              <div className="h-3.5 w-3/5 rounded bg-[#efefe9] dark:bg-[#1a1d22]" />
              <div className="h-3 w-2/5 rounded bg-[#efefe9] dark:bg-[#1a1d22]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
