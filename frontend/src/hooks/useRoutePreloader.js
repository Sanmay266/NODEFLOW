/**
 * Route Preloader Hook
 * Preloads lazy-loaded route chunks on hover for instant navigation
 */

import { useCallback } from 'react';

// Map of routes to their lazy-loaded chunks
const routeChunks = {
  '/workflows': () => import(/* webpackChunkName: "workflows" */ '../components/WorkflowList'),
  '/designer': () => import(/* webpackChunkName: "designer" */ '../components/WorkflowDesigner'),
  '/credentials': () => import(/* webpackChunkName: "credentials" */ '../components/CredentialManager'),
  '/templates': () => import(/* webpackChunkName: "templates" */ '../components/Templates'),
  '/settings': () => import(/* webpackChunkName: "user-settings" */ '../components/Settings'),
  '/workflow-settings': () => import(/* webpackChunkName: "settings" */ '../components/WorkflowSettings'),
};

// Track which routes have been preloaded
const preloadedRoutes = new Set();

export const useRoutePreloader = () => {
  const preloadRoute = useCallback((routePath) => {
    // Find matching route chunk
    const chunkKey = Object.keys(routeChunks).find(key => routePath.includes(key));
    
    if (chunkKey && !preloadedRoutes.has(chunkKey)) {
      preloadedRoutes.add(chunkKey);
      routeChunks[chunkKey]().catch(() => {
        // Silently fail - chunk will load on navigation
        preloadedRoutes.delete(chunkKey);
      });
    }
  }, []);

  // Create hover handlers for navigation links
  const createPreloadHandlers = useCallback((routePath) => ({
    onMouseEnter: () => preloadRoute(routePath),
    onTouchStart: () => preloadRoute(routePath), // Mobile support
  }), [preloadRoute]);

  return { preloadRoute, createPreloadHandlers };
};
