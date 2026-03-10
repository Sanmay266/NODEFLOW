/**
 * Optimistic Data Hook
 * Shows cached data immediately, refreshes in background
 */

import { useState, useEffect, useCallback, useRef } from 'react';

// Use a module-level cache with WeakRef-like cleanup
const cache = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// Track active subscriptions for cleanup
const activeSubscriptions = new Map();

// Expose cache globally for Dashboard optimistic updates (with cleanup tracking)
if (typeof window !== 'undefined') {
  window.__optimisticCache = {
    get: (key) => cache.get(key),
    set: (key, value) => cache.set(key, value),
    delete: (key) => cache.delete(key),
    clear: () => cache.clear()
  };
}

export function useOptimisticData(key, fetchFn, options = {}) {
  const { 
    refreshInterval = 30000, // 30 seconds
    staleTime = 300000, // 5 minutes - cache is almost never stale
    enabled = true 
  } = options;

  const [data, setData] = useState(() => {
    const cached = cache.get(key);
    return cached?.data ?? undefined;
  });
  
  const [isLoading, setIsLoading] = useState(() => {
    // Only show loading if there's no cache
    const cached = cache.get(key);
    return !cached;
  });
  
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const intervalRef = useRef();
  const isMountedRef = useRef(true);
  const hasFetchedRef = useRef(false);

  const fetchData = useCallback(async (isBackground = false) => {
    if (!enabled || !isMountedRef.current) return;

    try {
      if (!isBackground) setIsLoading(true);
      else setIsRefreshing(true);

      const result = await fetchFn();
      
      if (!isMountedRef.current) return;
      
      // Ensure result is not null/undefined
      const safeResult = result !== null && result !== undefined ? result : [];
      
      // Cache the result
      cache.set(key, {
        data: safeResult,
        timestamp: Date.now()
      });
      
      setData(safeResult);
      setError(null);
      hasFetchedRef.current = true;
    } catch (err) {
      if (!isMountedRef.current) return;
      
      console.error(`Failed to fetch ${key}:`, err);
      setError(err);
      
      // If background refresh fails, keep showing cached data
      if (!isBackground) {
        const cached = cache.get(key);
        if (cached?.data) {
          setData(cached.data);
        }
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [key, fetchFn, enabled]);

  // Initial load - ALWAYS show cached data first, never wait
  useEffect(() => {
    if (!enabled) return;

    const cached = cache.get(key);
    
    if (cached) {
      // Always show cached data immediately
      setData(cached.data);
      setIsLoading(false);
      
      // Never refresh automatically - only on manual refresh or interval
      // This makes navigation instant
    } else if (!hasFetchedRef.current) {
      // No cached data and haven't fetched yet, fetch it
      fetchData(false);
    }
  }, [key, enabled, fetchData]);

  // Track active subscriptions for this key
  useEffect(() => {
    const count = (activeSubscriptions.get(key) || 0) + 1;
    activeSubscriptions.set(key, count);
    
    return () => {
      const newCount = (activeSubscriptions.get(key) || 1) - 1;
      if (newCount <= 0) {
        activeSubscriptions.delete(key);
        // Optionally clear cache for keys with no active subscribers after a delay
        // This prevents memory leaks for abandoned cache entries
        setTimeout(() => {
          if (!activeSubscriptions.has(key)) {
            // Key still has no subscribers, safe to mark for potential cleanup
            const cached = cache.get(key);
            if (cached) {
              cached.lastAccess = Date.now();
            }
          }
        }, CACHE_DURATION);
      } else {
        activeSubscriptions.set(key, newCount);
      }
    };
  }, [key]);

  // Auto-refresh interval
  useEffect(() => {
    if (!enabled || !refreshInterval) return;

    intervalRef.current = setInterval(() => {
      fetchData(true);
    }, refreshInterval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [enabled, refreshInterval, fetchData]);
  
  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(() => {
    fetchData(false);
  }, [fetchData]);

  const invalidate = useCallback(() => {
    cache.delete(key);
    hasFetchedRef.current = false;
    fetchData(false);
  }, [key, fetchData]);

  // Allow external updates (e.g., from WebSocket)
  const updateData = useCallback((updater) => {
    setData(prev => {
      const newData = typeof updater === 'function' ? updater(prev) : updater;
      // Also update the cache
      cache.set(key, {
        data: newData,
        timestamp: Date.now()
      });
      return newData;
    });
  }, [key]);

  return {
    data,
    isLoading,
    isRefreshing,
    error,
    refresh,
    invalidate,
    setData: updateData
  };
}

// Clear old cache entries periodically - enhanced with subscription awareness
let cleanupIntervalId = null;

const startCacheCleanup = () => {
  if (cleanupIntervalId) return;
  
  cleanupIntervalId = setInterval(() => {
    const now = Date.now();
    for (const [key, value] of cache.entries()) {
      // Only delete if:
      // 1. Cache is older than CACHE_DURATION
      // 2. No active subscribers for this key
      const hasSubscribers = activeSubscriptions.has(key);
      const isExpired = now - value.timestamp > CACHE_DURATION;
      const isStale = value.lastAccess && (now - value.lastAccess > CACHE_DURATION);
      
      if ((isExpired || isStale) && !hasSubscribers) {
        cache.delete(key);
      }
    }
  }, CACHE_DURATION);
};

// Start cleanup on module load
startCacheCleanup();

// Cleanup function for testing or app shutdown
export const clearOptimisticCache = () => {
  cache.clear();
  activeSubscriptions.clear();
};

export const stopCacheCleanup = () => {
  if (cleanupIntervalId) {
    clearInterval(cleanupIntervalId);
    cleanupIntervalId = null;
  }
};