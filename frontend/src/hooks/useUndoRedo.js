/**
 * Custom hook for undo/redo functionality
 * Manages history stack for workflow operations
 */

import { useState, useCallback, useRef, useEffect } from 'react';

const MAX_HISTORY_SIZE = 50;

export const useUndoRedo = (initialState, options = {}) => {
  const {
    maxHistorySize = MAX_HISTORY_SIZE,
    debounceMs = 300,
    shouldSaveState = () => true,
    onStateChange
  } = options;

  const [currentState, setCurrentState] = useState(initialState);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [history, setHistory] = useState([initialState]);
  
  const debounceTimer = useRef(null);
  const lastSavedState = useRef(JSON.stringify(initialState));

  // Save state to history with debouncing
  const saveState = useCallback((state, immediate = false) => {
    if (!shouldSaveState(state)) return;

    const stateStr = JSON.stringify(state);
    if (stateStr === lastSavedState.current) return;

    const doSave = () => {
      setHistory(prev => {
        const newHistory = prev.slice(0, historyIndex + 1);
        newHistory.push(state);
        
        // Limit history size
        if (newHistory.length > maxHistorySize) {
          newHistory.shift();
          setHistoryIndex(prev => Math.max(0, prev - 1));
          return newHistory;
        }
        
        setHistoryIndex(newHistory.length - 1);
        return newHistory;
      });
      
      lastSavedState.current = stateStr;
    };

    if (immediate) {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      doSave();
    } else {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      debounceTimer.current = setTimeout(doSave, debounceMs);
    }
  }, [historyIndex, maxHistorySize, debounceMs, shouldSaveState]);

  // Update current state and save to history
  const setState = useCallback((newState, immediate = false) => {
    setCurrentState(newState);
    saveState(newState, immediate);
    onStateChange?.(newState);
  }, [saveState, onStateChange]);

  // Undo operation
  const undo = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      const previousState = history[newIndex];
      
      setHistoryIndex(newIndex);
      setCurrentState(previousState);
      onStateChange?.(previousState);
      
      return previousState;
    }
    return currentState;
  }, [historyIndex, history, currentState, onStateChange]);

  // Redo operation
  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      const nextState = history[newIndex];
      
      setHistoryIndex(newIndex);
      setCurrentState(nextState);
      onStateChange?.(nextState);
      
      return nextState;
    }
    return currentState;
  }, [historyIndex, history, currentState, onStateChange]);

  // Clear history
  const clearHistory = useCallback(() => {
    setHistory([currentState]);
    setHistoryIndex(0);
    lastSavedState.current = JSON.stringify(currentState);
  }, [currentState]);

  // Jump to specific history index
  const jumpToHistory = useCallback((index) => {
    if (index >= 0 && index < history.length) {
      const targetState = history[index];
      setHistoryIndex(index);
      setCurrentState(targetState);
      onStateChange?.(targetState);
      return targetState;
    }
    return currentState;
  }, [history, currentState, onStateChange]);

  // Get history info
  const getHistoryInfo = useCallback(() => ({
    canUndo: historyIndex > 0,
    canRedo: historyIndex < history.length - 1,
    historyLength: history.length,
    currentIndex: historyIndex,
    undoCount: historyIndex,
    redoCount: history.length - historyIndex - 1
  }), [historyIndex, history.length]);

  // Cleanup debounce timer
  useEffect(() => {
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, []);

  return {
    state: currentState,
    setState,
    undo,
    redo,
    clearHistory,
    jumpToHistory,
    ...getHistoryInfo()
  };
};

export default useUndoRedo;