/**
 * Custom hook for keyboard shortcuts and undo/redo functionality
 * Provides essential workflow editor shortcuts
 */

import { useEffect, useCallback, useRef } from 'react';

export const useKeyboardShortcuts = ({
  onSave,
  onUndo,
  onRedo,
  onDelete,
  onDuplicate,
  onSelectAll,
  onCopy,
  onPaste,
  onDeselect,
  onZoomIn,
  onZoomOut,
  onFitView,
  // Alignment callbacks
  onAlignLeft,
  onAlignRight,
  onAlignTop,
  onAlignBottom,
  onAlignCenterHorizontal,
  onAlignCenterVertical,
  onDistributeHorizontal,
  onDistributeVertical,
  selectedNodes = [],
  canUndo = false,
  canRedo = false,
  disabled = false
}) => {
  const keysPressed = useRef(new Set());

  const handleKeyDown = useCallback((event) => {
    if (disabled) return;

    // Don't trigger shortcuts when typing in inputs
    if (event.target.tagName === 'INPUT' || 
        event.target.tagName === 'TEXTAREA' || 
        event.target.contentEditable === 'true') {
      return;
    }

    const key = event.key.toLowerCase();
    const ctrl = event.ctrlKey || event.metaKey; // Support both Ctrl and Cmd
    const shift = event.shiftKey;

    keysPressed.current.add(key);

    // Prevent default for our shortcuts
    const shouldPreventDefault = () => {
      if (ctrl && key === 's') return true; // Save
      if (ctrl && key === 'z') return true; // Undo/Redo
      if (ctrl && key === 'd') return true; // Duplicate
      if (ctrl && key === 'a') return true; // Select All
      if (ctrl && key === 'c') return true; // Copy
      if (ctrl && key === 'v') return true; // Paste
      if (key === 'delete' || key === 'backspace') return true; // Delete
      if (key === 'escape') return true; // Deselect
      return false;
    };

    if (shouldPreventDefault()) {
      event.preventDefault();
    }

    // Handle shortcuts
    if (ctrl && key === 's') {
      // Save workflow
      onSave?.();
    } else if (ctrl && shift && key === 'z') {
      // Redo
      if (canRedo) onRedo?.();
    } else if (ctrl && key === 'z') {
      // Undo
      if (canUndo) onUndo?.();
    } else if (key === 'delete' || key === 'backspace') {
      // Delete selected nodes
      if (selectedNodes.length > 0) {
        onDelete?.(selectedNodes);
      }
    } else if (ctrl && key === 'd') {
      // Duplicate selected nodes
      if (selectedNodes.length > 0) {
        onDuplicate?.(selectedNodes);
      }
    } else if (ctrl && key === 'a') {
      // Select all nodes
      onSelectAll?.();
    } else if (ctrl && key === 'c') {
      // Copy selected nodes
      if (selectedNodes.length > 0) {
        onCopy?.(selectedNodes);
      }
    } else if (ctrl && key === 'v') {
      // Paste nodes
      onPaste?.();
    } else if (key === 'escape') {
      // Deselect all
      onDeselect?.();
    } else if ((ctrl && key === '=') || (ctrl && key === '+')) {
      // Zoom in
      onZoomIn?.();
    } else if (ctrl && key === '-') {
      // Zoom out
      onZoomOut?.();
    } else if (ctrl && key === '0') {
      // Fit view
      onFitView?.();
    } else if (shift && key === 'l') {
      // Align left
      if (selectedNodes.length >= 2) onAlignLeft?.(selectedNodes);
    } else if (shift && key === 'r') {
      // Align right
      if (selectedNodes.length >= 2) onAlignRight?.(selectedNodes);
    } else if (shift && key === 't') {
      // Align top
      if (selectedNodes.length >= 2) onAlignTop?.(selectedNodes);
    } else if (shift && key === 'b') {
      // Align bottom
      if (selectedNodes.length >= 2) onAlignBottom?.(selectedNodes);
    } else if (shift && key === 'c') {
      // Align center horizontal
      if (selectedNodes.length >= 2) onAlignCenterHorizontal?.(selectedNodes);
    } else if (shift && key === 'm') {
      // Align center vertical (M for middle)
      if (selectedNodes.length >= 2) onAlignCenterVertical?.(selectedNodes);
    } else if (shift && key === 'h') {
      // Distribute horizontal
      if (selectedNodes.length >= 3) onDistributeHorizontal?.(selectedNodes);
    } else if (shift && key === 'v') {
      // Distribute vertical
      if (selectedNodes.length >= 3) onDistributeVertical?.(selectedNodes);
    }
  }, [
    disabled, onSave, onUndo, onRedo, onDelete, onDuplicate, 
    onSelectAll, onCopy, onPaste, onDeselect, onZoomIn, onZoomOut, 
    onFitView, selectedNodes, canUndo, canRedo,
    onAlignLeft, onAlignRight, onAlignTop, onAlignBottom,
    onAlignCenterHorizontal, onAlignCenterVertical,
    onDistributeHorizontal, onDistributeVertical
  ]);

  const handleKeyUp = useCallback((event) => {
    keysPressed.current.delete(event.key.toLowerCase());
  }, []);

  useEffect(() => {
    if (disabled) return;

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp, disabled]);

  // Return current pressed keys for external use
  return {
    keysPressed: keysPressed.current,
    isKeyPressed: (key) => keysPressed.current.has(key.toLowerCase())
  };
};

export default useKeyboardShortcuts;