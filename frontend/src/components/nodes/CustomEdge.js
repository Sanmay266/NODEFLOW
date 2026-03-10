/**
 * Custom Edge Component with Delete Button
 * Shows a delete button when the edge is selected or hovered
 */

import { useState } from 'react';
import { getSmoothStepPath, BaseEdge, EdgeLabelRenderer } from 'reactflow';
import { X } from 'lucide-react';

const CustomEdge = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  selected,
  data
}) => {
  const [isHovered, setIsHovered] = useState(false);

  // Get the path for smoothstep edge
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  // Determine edge color based on status
  const getEdgeStyle = () => {
    const baseStyle = {
      strokeWidth: selected || isHovered ? 3 : 2,
      stroke: '#94a3b8',
      ...style
    };

    if (selected) {
      baseStyle.stroke = '#3b82f6';
    } else if (isHovered) {
      baseStyle.stroke = '#64748b';
    }

    return baseStyle;
  };

  const handleDelete = (event) => {
    event.stopPropagation();
    if (data?.onDelete) {
      data.onDelete(id);
    }
  };

  return (
    <>
      {/* Invisible wider path for easier hover detection */}
      <path
        d={edgePath}
        fill="none"
        strokeWidth={20}
        stroke="transparent"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{ cursor: 'pointer' }}
      />
      
      {/* Visible edge path */}
      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        style={getEdgeStyle()}
      />

      {/* Delete button - shown on hover or selection */}
      {(isHovered || selected) && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className="nodrag nopan"
          >
            <button
              onClick={handleDelete}
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              className="flex items-center justify-center w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full shadow-md transition-all duration-150 hover:scale-110"
              title="Delete connection"
            >
              <X size={12} strokeWidth={3} />
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
};

export default CustomEdge;
