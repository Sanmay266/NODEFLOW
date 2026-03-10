/**
 * AlignmentGuides Component
 * Shows temporary visual guides when aligning nodes
 */

import React from 'react';

const AlignmentGuides = ({ guides = [] }) => {
  if (guides.length === 0) return null;

  return (
    <svg
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 1000
      }}
    >
      {guides.map((guide, index) => {
        if (guide.type === 'vertical') {
          return (
            <line
              key={`guide-${index}`}
              x1={guide.position}
              y1={0}
              x2={guide.position}
              y2="100%"
              stroke="#3b82f6"
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.6"
            />
          );
        } else if (guide.type === 'horizontal') {
          return (
            <line
              key={`guide-${index}`}
              x1={0}
              y1={guide.position}
              x2="100%"
              y2={guide.position}
              stroke="#3b82f6"
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.6"
            />
          );
        }
        return null;
      })}
    </svg>
  );
};

export default AlignmentGuides;
