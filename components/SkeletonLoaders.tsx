
import React from 'react';

const SkeletonBlock = ({ className }: { className?: string }) => (
  <div className={`bg-gray-200 dark:bg-gray-700 animate-pulse rounded-lg ${className}`}></div>
);

export const DashboardSkeleton = () => (
  <div className="p-6 space-y-6 max-w-5xl mx-auto">
    <div className="flex justify-between items-end mb-6">
      <div className="space-y-2">
        <SkeletonBlock className="h-8 w-48" />
        <SkeletonBlock className="h-4 w-32" />
      </div>
      <SkeletonBlock className="h-8 w-32 rounded-full" />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 h-64 bg-gray-100 dark:bg-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 relative overflow-hidden">
         <div className="absolute inset-0 bg-gradient-to-r from-gray-100 via-gray-50 to-gray-100 dark:from-gray-800 dark:via-gray-700 dark:to-gray-800 animate-pulse"></div>
      </div>
      <div className="flex flex-col gap-6">
        <SkeletonBlock className="h-40 w-full" />
        <SkeletonBlock className="h-32 w-full" />
      </div>
    </div>
  </div>
);

export const AgendaSkeleton = () => (
  <div className="flex flex-col h-full bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden transition-colors">
    <div className="h-16 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 flex items-center px-4 gap-4">
      <SkeletonBlock className="h-8 w-32" />
      <SkeletonBlock className="h-8 w-24 ml-auto" />
    </div>
    <div className="flex-1 overflow-hidden relative flex">
      <div className="w-16 border-r border-gray-100 dark:border-gray-700 flex-shrink-0 bg-white dark:bg-gray-800">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="h-20 border-b border-gray-50 dark:border-gray-700 flex justify-center pt-2">
            <SkeletonBlock className="h-4 w-8" />
          </div>
        ))}
      </div>
      <div className="flex-1 flex bg-white dark:bg-gray-800">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="flex-1 border-r border-gray-100 dark:border-gray-700 relative">
             <div className="h-12 border-b border-gray-100 dark:border-gray-700 flex items-center justify-center gap-2 p-2">
                <SkeletonBlock className="h-8 w-8 rounded-full" />
                <SkeletonBlock className="h-4 w-24" />
             </div>
             <div className="p-2 space-y-8 mt-4">
                <SkeletonBlock className="h-24 w-full opacity-50" />
                <SkeletonBlock className="h-32 w-full opacity-50 mt-12" />
             </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);
