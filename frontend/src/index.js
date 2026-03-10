import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';

// ============================================================================
// COMPLETE ResizeObserver Error Suppression (Earliest possible point)
// This MUST run before any React components mount
// ============================================================================

// Step 1: Patch ResizeObserver to use requestAnimationFrame
const OriginalResizeObserver = window.ResizeObserver;
if (OriginalResizeObserver) {
  window.ResizeObserver = class PatchedResizeObserver extends OriginalResizeObserver {
    constructor(callback) {
      super((entries, observer) => {
        // Wrap callback in requestAnimationFrame to prevent loop errors
        window.requestAnimationFrame(() => {
          if (document.hidden) return; // Skip if tab is hidden
          callback(entries, observer);
        });
      });
    }
  };
}

// Step 2: Suppress error events
window.addEventListener('error', (event) => {
  if (event.message?.includes?.('ResizeObserver') || 
      event.error?.message?.includes?.('ResizeObserver')) {
    event.stopImmediatePropagation();
    event.preventDefault();
    return true;
  }
}, true);

// Step 3: Suppress unhandled rejections
window.addEventListener('unhandledrejection', (event) => {
  if (event.reason?.message?.includes?.('ResizeObserver')) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);

// Step 4: Override console methods
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

console.error = (...args) => {
  const msg = args[0];
  if (typeof msg === 'string' && msg.includes('ResizeObserver')) return;
  if (msg?.message?.includes?.('ResizeObserver')) return;
  if (msg?.toString?.()?.includes?.('ResizeObserver')) return;
  originalConsoleError.apply(console, args);
};

console.warn = (...args) => {
  const msg = args[0];
  if (typeof msg === 'string' && msg.includes('ResizeObserver')) return;
  originalConsoleWarn.apply(console, args);
};

// ============================================================================

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  // StrictMode disabled in development to prevent navigation lag
  // StrictMode causes double-mounting/unmounting which slows down complex components like WorkflowDesigner
  // Re-enable for production builds if needed
  <App />
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
