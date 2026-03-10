/**
 * Skeleton Loading Components
 * Provides various skeleton loaders for different UI patterns
 */

import React from 'react';

// Base skeleton with shimmer animation
export const Skeleton = ({ className = '', style = {} }) => (
  <div
    className={`animate-pulse bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 bg-[length:200%_100%] rounded ${className}`}
    style={{
      animation: 'shimmer 1.5s ease-in-out infinite',
      ...style
    }}
  />
);

// Text line skeleton
export const SkeletonText = ({ lines = 1, className = '' }) => (
  <div className={`space-y-2 ${className}`}>
    {Array.from({ length: lines }).map((_, i) => (
      <Skeleton
        key={i}
        className="h-4 rounded"
        style={{ width: i === lines - 1 && lines > 1 ? '70%' : '100%' }}
      />
    ))}
  </div>
);

// Avatar/Icon skeleton
export const SkeletonAvatar = ({ size = 'md', className = '' }) => {
  const sizes = { sm: 'w-8 h-8', md: 'w-10 h-10', lg: 'w-12 h-12', xl: 'w-16 h-16' };
  return <Skeleton className={`${sizes[size]} rounded-full ${className}`} />;
};

// Button skeleton
export const SkeletonButton = ({ width = 'w-24', className = '' }) => (
  <Skeleton className={`h-10 ${width} rounded-lg ${className}`} />
);

// Card skeleton
export const SkeletonCard = ({ className = '' }) => (
  <div className={`bg-white rounded-xl border border-gray-100 p-5 ${className}`}>
    <div className="flex items-start gap-3 mb-4">
      <SkeletonAvatar size="md" />
      <div className="flex-1">
        <Skeleton className="h-5 w-3/4 mb-2" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>
    <SkeletonText lines={2} />
    <div className="flex gap-2 mt-4">
      <Skeleton className="h-6 w-16 rounded-full" />
      <Skeleton className="h-6 w-20 rounded-full" />
    </div>
  </div>
);

// Workflow card skeleton - matches Dashboard workflow list item
export const SkeletonWorkflowCard = ({ className = '' }) => (
  <div className={`flex items-center justify-between p-4 border border-gray-100 rounded-lg ${className}`}>
    <div className="flex items-center gap-4 flex-1">
      <Skeleton className="w-10 h-10 rounded-lg" />
      <div className="flex-1">
        <Skeleton className="h-4 w-48 mb-2" />
        <Skeleton className="h-3 w-32" />
      </div>
    </div>
    <div className="flex items-center gap-4">
      <Skeleton className="h-6 w-16 rounded-full" />
      <Skeleton className="h-5 w-9 rounded-full" />
      <Skeleton className="h-8 w-8 rounded-lg" />
    </div>
  </div>
);

// Stats card skeleton
export const SkeletonStatsCard = ({ className = '' }) => (
  <div className={`bg-white rounded-xl border border-gray-100 p-4 ${className}`}>
    <Skeleton className="h-3 w-24 mb-3" />
    <Skeleton className="h-8 w-16" />
  </div>
);

// Table skeleton
export const SkeletonTable = ({ rows = 5, cols = 4, className = '' }) => (
  <div className={`bg-white rounded-xl border border-gray-100 overflow-hidden ${className}`}>
    {/* Header */}
    <div className="flex gap-4 p-4 bg-gray-50 border-b border-gray-100">
      {Array.from({ length: cols }).map((_, i) => (
        <Skeleton key={i} className="h-4 flex-1" />
      ))}
    </div>
    {/* Rows */}
    {Array.from({ length: rows }).map((_, rowIdx) => (
      <div key={rowIdx} className="flex gap-4 p-4 border-b border-gray-50 last:border-0">
        {Array.from({ length: cols }).map((_, colIdx) => (
          <Skeleton
            key={colIdx}
            className="h-4 flex-1"
            style={{ opacity: 1 - (rowIdx * 0.1) }}
          />
        ))}
      </div>
    ))}
  </div>
);

// List item skeleton
export const SkeletonListItem = ({ hasAvatar = true, className = '' }) => (
  <div className={`flex items-center gap-3 p-3 ${className}`}>
    {hasAvatar && <SkeletonAvatar size="sm" />}
    <div className="flex-1">
      <Skeleton className="h-4 w-3/4 mb-1" />
      <Skeleton className="h-3 w-1/2" />
    </div>
    <Skeleton className="h-4 w-4" />
  </div>
);

// Node palette skeleton
export const SkeletonNodePalette = ({ className = '' }) => (
  <div className={`bg-white p-4 ${className}`}>
    <Skeleton className="h-10 w-full rounded-lg mb-4" />
    <Skeleton className="h-4 w-20 mb-3" />
    {Array.from({ length: 6 }).map((_, i) => (
      <div key={i} className="flex items-start gap-3 p-3 mb-2">
        <Skeleton className="w-5 h-5 rounded" />
        <div className="flex-1">
          <Skeleton className="h-4 w-3/4 mb-1" />
          <Skeleton className="h-3 w-full" />
        </div>
      </div>
    ))}
  </div>
);

// Config panel skeleton
export const SkeletonConfigPanel = ({ className = '' }) => (
  <div className={`bg-white rounded-2xl p-6 ${className}`}>
    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-100">
      <Skeleton className="w-10 h-10 rounded-xl" />
      <div className="flex-1">
        <Skeleton className="h-5 w-1/2 mb-1" />
        <Skeleton className="h-3 w-1/3" />
      </div>
      <Skeleton className="w-8 h-8 rounded-lg" />
    </div>
    <div className="flex gap-4 mb-6">
      <Skeleton className="h-8 w-24 rounded" />
      <Skeleton className="h-8 w-20 rounded" />
    </div>
    {Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="mb-4">
        <Skeleton className="h-4 w-24 mb-2" />
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
    ))}
    <Skeleton className="h-10 w-full rounded-lg mt-6" />
  </div>
);

// Canvas skeleton with fake nodes
export const SkeletonCanvas = ({ className = '' }) => (
  <div className={`relative bg-slate-50 overflow-hidden ${className}`} style={{ minHeight: '400px' }}>
    <div className="absolute inset-0 opacity-40">
      <svg width="100%" height="100%">
        <defs>
          <pattern id="skeleton-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1" fill="#cbd5e1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#skeleton-grid)" />
      </svg>
    </div>
    <div className="absolute top-16 left-16"><SkeletonNode /></div>
    <div className="absolute top-16 left-72"><SkeletonNode /></div>
    <div className="absolute top-40 left-44"><SkeletonNode /></div>
    <svg className="absolute inset-0 pointer-events-none" style={{ zIndex: 0 }}>
      <path d="M 180 60 Q 220 60 240 80" stroke="#e2e8f0" strokeWidth="2" fill="none" strokeDasharray="4 4" />
    </svg>
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-6 shadow-lg border border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-500 animate-pulse" />
          <div>
            <Skeleton className="h-4 w-32 mb-1" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      </div>
    </div>
  </div>
);

// Single node skeleton
export const SkeletonNode = ({ className = '' }) => (
  <div className={`bg-white rounded-xl border border-gray-200 p-4 w-48 shadow-sm ${className}`}>
    <div className="flex items-center gap-2 mb-2">
      <Skeleton className="w-8 h-8 rounded-lg" />
      <div className="flex-1">
        <Skeleton className="h-4 w-full mb-1" />
        <Skeleton className="h-2 w-2/3" />
      </div>
    </div>
    <Skeleton className="h-3 w-full" />
  </div>
);

// Dashboard skeleton
export const SkeletonDashboard = () => (
  <div className="p-8">
    <div className="flex justify-between items-center mb-8">
      <div>
        <Skeleton className="h-8 w-32 mb-2" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="h-10 w-36 rounded-lg" />
    </div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      {Array.from({ length: 4 }).map((_, i) => (<SkeletonStatsCard key={i} />))}
    </div>
    <div className="flex gap-4 mb-6 border-b border-gray-100 pb-3">
      <Skeleton className="h-6 w-20" />
      <Skeleton className="h-6 w-24" />
      <Skeleton className="h-6 w-20" />
    </div>
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (<SkeletonWorkflowCard key={i} />))}
    </div>
  </div>
);

// Credentials list skeleton
export const SkeletonCredentialsList = () => (
  <div className="space-y-3">
    {Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="flex items-center justify-between p-4 border border-gray-100 rounded-lg">
        <div className="flex items-center gap-4">
          <Skeleton className="w-10 h-10 rounded-lg" />
          <div>
            <Skeleton className="h-4 w-32 mb-2" />
            <Skeleton className="h-3 w-48" />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-6 w-14 rounded-full" />
          <Skeleton className="h-8 w-8 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);

// Executions list skeleton
export const SkeletonExecutionsList = () => (
  <div className="space-y-3">
    {Array.from({ length: 6 }).map((_, i) => (
      <div key={i} className="flex items-center justify-between p-4 border border-gray-100 rounded-lg">
        <div className="flex items-center gap-4">
          <Skeleton className="w-10 h-10 rounded-lg" />
          <div>
            <Skeleton className="h-4 w-40 mb-2" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      </div>
    ))}
  </div>
);

// Templates list skeleton
export const SkeletonTemplatesList = () => (
  <div className="space-y-3">
    {Array.from({ length: 5 }).map((_, i) => (
      <div key={i} className="flex items-center justify-between p-4 border border-gray-100 rounded-lg">
        <div className="flex items-center gap-4 flex-1">
          <Skeleton className="w-10 h-10 rounded-lg" />
          <div className="flex-1">
            <Skeleton className="h-4 w-48 mb-2" />
            <Skeleton className="h-3 w-64" />
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex gap-1.5">
            <Skeleton className="h-6 w-14 rounded" />
            <Skeleton className="h-6 w-16 rounded" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-8 w-14 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);

// Version history skeleton
export const SkeletonVersionHistory = ({ className = '' }) => (
  <div className={`bg-white rounded-lg border border-gray-200 p-4 ${className}`}>
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <Skeleton className="w-5 h-5 rounded" />
        <Skeleton className="h-5 w-32" />
      </div>
      <Skeleton className="w-6 h-6 rounded" />
    </div>
    {Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="border border-gray-100 rounded-lg p-3 mb-2">
        <div className="flex items-start gap-3">
          <Skeleton className="w-4 h-4 rounded mt-1" />
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <Skeleton className="h-4 w-12" />
              {i === 0 && <Skeleton className="h-5 w-16 rounded-full" />}
            </div>
            <Skeleton className="h-3 w-3/4 mb-2" />
            <div className="flex gap-4">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
          <Skeleton className="h-7 w-20 rounded" />
        </div>
      </div>
    ))}
  </div>
);

// Empty state component
export const EmptyState = ({ icon: Icon, title, description, action, actionLabel, className = '' }) => (
  <div className={`p-12 text-center border-dashed border-2 border-gray-200 bg-transparent rounded-lg ${className}`}>
    {Icon && (
      <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center text-gray-400 mx-auto mb-4">
        <Icon size={32} />
      </div>
    )}
    <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
    {description && <p className="text-gray-500 mb-6 max-w-xs mx-auto">{description}</p>}
    {action && actionLabel && (
      <button onClick={action} className="inline-flex items-center gap-2 px-6 py-2 bg-indigo-600 text-white rounded-lg font-medium text-sm hover:bg-indigo-700 transition-colors">
        {actionLabel}
      </button>
    )}
  </div>
);

// Add shimmer animation to global styles
const SHIMMER_STYLE_ID = 'skeleton-shimmer-style';
const shimmerStyle = `@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }`;

if (typeof document !== 'undefined' && !document.getElementById(SHIMMER_STYLE_ID)) {
  const styleEl = document.createElement('style');
  styleEl.id = SHIMMER_STYLE_ID;
  styleEl.textContent = shimmerStyle;
  document.head.appendChild(styleEl);
}

const SkeletonExports = {
  Skeleton, SkeletonText, SkeletonAvatar, SkeletonButton, SkeletonCard, SkeletonWorkflowCard,
  SkeletonStatsCard, SkeletonTable, SkeletonListItem, SkeletonNodePalette, SkeletonConfigPanel,
  SkeletonCanvas, SkeletonNode, SkeletonDashboard, SkeletonCredentialsList, SkeletonExecutionsList,
  SkeletonTemplatesList, SkeletonVersionHistory, EmptyState
};

export default SkeletonExports;