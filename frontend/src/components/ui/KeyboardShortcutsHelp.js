/**
 * Keyboard Shortcuts Help Component
 * Shows available keyboard shortcuts in a tooltip
 */

import React, { useState } from 'react';
import { Keyboard, X } from 'lucide-react';

const KeyboardShortcutsHelp = () => {
  const [isOpen, setIsOpen] = useState(false);

  const shortcuts = [
    { key: 'Ctrl+S', description: 'Save workflow' },
    { key: 'Ctrl+Z', description: 'Undo' },
    { key: 'Ctrl+Shift+Z', description: 'Redo' },
    { key: 'Delete', description: 'Delete selected nodes' },
    { key: 'Ctrl+D', description: 'Duplicate selected nodes' },
    { key: 'Ctrl+A', description: 'Select all nodes' },
    { key: 'Ctrl+C', description: 'Copy selected nodes' },
    { key: 'Ctrl+V', description: 'Paste nodes' },
    { key: 'Escape', description: 'Deselect all' },
    { key: 'Ctrl++', description: 'Zoom in' },
    { key: 'Ctrl+-', description: 'Zoom out' },
    { key: 'Ctrl+0', description: 'Fit view' },
  ];

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 z-50 p-3 bg-white border border-gray-200 rounded-full shadow-lg hover:shadow-xl transition-all hover:bg-gray-50"
        title="Keyboard Shortcuts"
      >
        <Keyboard size={20} className="text-gray-600" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-white border border-gray-200 rounded-lg shadow-xl p-4 w-80">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <Keyboard size={18} />
          Keyboard Shortcuts
        </h3>
        <button
          onClick={() => setIsOpen(false)}
          className="p-1 hover:bg-gray-100 rounded"
        >
          <X size={16} className="text-gray-500" />
        </button>
      </div>
      
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {shortcuts.map((shortcut, index) => (
          <div key={index} className="flex items-center justify-between text-sm">
            <span className="text-gray-600">{shortcut.description}</span>
            <kbd className="px-2 py-1 bg-gray-100 border border-gray-300 rounded text-xs font-mono text-gray-800">
              {shortcut.key}
            </kbd>
          </div>
        ))}
      </div>
      
      <div className="mt-3 pt-3 border-t border-gray-200 text-xs text-gray-500">
        Use Ctrl+Click to multi-select nodes
      </div>
    </div>
  );
};

export default KeyboardShortcutsHelp;