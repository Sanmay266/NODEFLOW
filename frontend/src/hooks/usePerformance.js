import { useCallback, useMemo, useRef, useEffect } from 'react';

/**
 * Custom hook for memoizing expensive computations
 * @param {Function} factory - Function that returns the computed value
 * @param {Array} deps - Dependencies array
 * @returns {any} Memoized value
 */
export const useDeepMemo = (factory, deps) => {
  const ref = useRef();
  const signalRef = useRef(0);

  const depsString = JSON.stringify(deps);
  
  if (ref.current === undefined || ref.current.depsString !== depsString) {
    ref.current = {
      value: factory(),
      depsString
    };
    signalRef.current += 1;
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ref.current.value, [signalRef.current]);
};

/**
 * Custom hook for stable callback references with deep dependency comparison
 * @param {Function} callback - Callback function
 * @param {Array} deps - Dependencies array
 * @returns {Function} Stable callback reference
 */
export const useStableCallback = (callback, deps) => {
  const ref = useRef();
  const depsString = JSON.stringify(deps);

  useEffect(() => {
    ref.current = { callback, depsString };
  });

  return useCallback((...args) => {
    return ref.current.callback(...args);
  }, []);
};

/**
 * Custom hook for debouncing values
 * @param {any} value - Value to debounce
 * @param {number} delay - Delay in milliseconds
 * @returns {any} Debounced value
 */
export const useDebounce = (value, delay = 300) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

/**
 * Custom hook for throttling function calls
 * @param {Function} callback - Function to throttle
 * @param {number} delay - Delay in milliseconds
 * @returns {Function} Throttled function
 */
export const useThrottle = (callback, delay = 300) => {
  const lastRun = useRef(Date.now());

  return useCallback((...args) => {
    const now = Date.now();
    
    if (now - lastRun.current >= delay) {
      callback(...args);
      lastRun.current = now;
    }
  }, [callback, delay]);
};

/**
 * Custom hook for measuring component render performance
 * @param {string} componentName - Name of the component
 * @param {Object} props - Component props to log
 */
export const useRenderPerformance = (componentName, props = {}) => {
  const renderCount = useRef(0);
  const startTime = useRef(Date.now());

  useEffect(() => {
    renderCount.current += 1;
    const renderTime = Date.now() - startTime.current;
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`[Performance] ${componentName} rendered ${renderCount.current} times (${renderTime}ms)`, props);
    }
    
    startTime.current = Date.now();
  });
};

/**
 * Custom hook for lazy loading data with caching
 * @param {Function} fetchFn - Function to fetch data
 * @param {Array} deps - Dependencies array
 * @param {Object} options - Options (cacheTime, staleTime)
 * @returns {Object} { data, loading, error, refetch }
 */
export const useLazyData = (fetchFn, deps = [], options = {}) => {
  const { cacheTime = 5 * 60 * 1000, staleTime = 30 * 1000 } = options;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const cacheRef = useRef({ data: null, timestamp: 0 });
  const abortControllerRef = useRef(null);

  const fetchData = useCallback(async () => {
    // Check cache
    const now = Date.now();
    if (cacheRef.current.data && (now - cacheRef.current.timestamp) < staleTime) {
      setData(cacheRef.current.data);
      return cacheRef.current.data;
    }

    // Abort previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    abortControllerRef.current = new AbortController();
    setLoading(true);
    setError(null);

    try {
      const result = await fetchFn(abortControllerRef.current.signal);
      cacheRef.current = { data: result, timestamp: Date.now() };
      setData(result);
      setLoading(false);
      return result;
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err);
        setLoading(false);
      }
      throw err;
    }
  }, [fetchFn, staleTime]);

  useEffect(() => {
    fetchData();
    
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, deps);

  return { data, loading, error, refetch: fetchData };
};

/**
 * Custom hook for virtual scrolling optimization
 * @param {Array} items - Array of items
 * @param {number} itemHeight - Height of each item
 * @param {number} containerHeight - Height of container
 * @returns {Object} { visibleItems, scrollHandler, containerStyle }
 */
export const useVirtualScroll = (items, itemHeight, containerHeight) => {
  const [scrollTop, setScrollTop] = useState(0);

  const visibleRange = useMemo(() => {
    const startIndex = Math.floor(scrollTop / itemHeight);
    const endIndex = Math.ceil((scrollTop + containerHeight) / itemHeight);
    return { startIndex, endIndex };
  }, [scrollTop, itemHeight, containerHeight]);

  const visibleItems = useMemo(() => {
    return items.slice(
      Math.max(0, visibleRange.startIndex - 5),
      Math.min(items.length, visibleRange.endIndex + 5)
    );
  }, [items, visibleRange]);

  const scrollHandler = useThrottle((e) => {
    setScrollTop(e.target.scrollTop);
  }, 16); // ~60fps

  const containerStyle = useMemo(() => ({
    height: items.length * itemHeight,
    position: 'relative'
  }), [items.length, itemHeight]);

  return { visibleItems, scrollHandler, containerStyle, visibleRange };
};

// Import useState for hooks that need it
import { useState } from 'react';
