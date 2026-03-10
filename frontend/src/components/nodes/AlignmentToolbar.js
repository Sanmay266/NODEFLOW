/**
 * AlignmentToolbar Component
 * Provides node alignment tools when multiple nodes are selected
 */

import React from 'react';
import {
  AlignLeft,
  AlignRight,
  AlignCenter,
  AlignStartVertical,
  AlignEndVertical,
  AlignVerticalJustifyCenter,
  Columns,
  Rows
} from 'lucide-react';

const AlignmentToolbar = ({
  selectedCount,
  onAlignLeft,
  onAlignRight,
  onAlignTop,
  onAlignBottom,
  onAlignCenterHorizontal,
  onAlignCenterVertical,
  onDistributeHorizontal,
  onDistributeVertical,
  position = 'top' // 'top' or 'floating'
}) => {
  if (selectedCount < 2) return null;

  const buttons = [
    {
      icon: AlignLeft,
      label: 'Align Left',
      onClick: onAlignLeft,
      shortcut: 'Shift+L'
    },
    {
      icon: AlignCenter,
      label: 'Align Center (H)',
      onClick: onAlignCenterHorizontal,
      shortcut: 'Shift+C'
    },
    {
      icon: AlignRight,
      label: 'Align Right',
      onClick: onAlignRight,
      shortcut: 'Shift+R'
    },
    { divider: true },
    {
      icon: AlignStartVertical,
      label: 'Align Top',
      onClick: onAlignTop,
      shortcut: 'Shift+T'
    },
    {
      icon: AlignVerticalJustifyCenter,
      label: 'Align Center (V)',
      onClick: onAlignCenterVertical,
      shortcut: 'Shift+M'
    },
    {
      icon: AlignEndVertical,
      label: 'Align Bottom',
      onClick: onAlignBottom,
      shortcut: 'Shift+B'
    },
    { divider: true },
    {
      icon: Columns,
      label: 'Distribute Horizontally',
      onClick: onDistributeHorizontal,
      shortcut: 'Shift+H',
      disabled: selectedCount < 3
    },
    {
      icon: Rows,
      label: 'Distribute Vertically',
      onClick: onDistributeVertical,
      shortcut: 'Shift+V',
      disabled: selectedCount < 3
    }
  ];

  const baseClasses = position === 'floating'
    ? 'fixed left-1/2 transform -translate-x-1/2 z-50 bg-white border border-gray-200 rounded-lg shadow-lg'
    : 'bg-white border-b border-gray-200';

  const positionClasses = position === 'floating'
    ? 'bottom-6'
    : '';

  return (
    <div className={`${baseClasses} ${positionClasses}`}>
      <div className="flex items-center gap-1 p-2">
        <div className="text-xs font-medium text-gray-600 px-2 mr-1">
          {selectedCount} nodes selected
        </div>
        
        {buttons.map((button, index) => {
          if (button.divider) {
            return (
              <div
                key={`divider-${index}`}
                className="w-px h-6 bg-gray-200 mx-1"
              />
            );
          }

          const Icon = button.icon;
          const isDisabled = button.disabled;

          return (
            <button
              key={button.label}
              onClick={button.onClick}
              disabled={isDisabled}
              className={`
                p-2 rounded hover:bg-gray-100 transition-colors
                ${isDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
              `}
              title={`${button.label} (${button.shortcut})`}
            >
              <Icon size={18} className="text-gray-700" />
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default AlignmentToolbar;
