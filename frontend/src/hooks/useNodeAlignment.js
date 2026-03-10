/**
 * useNodeAlignment Hook
 * Provides node alignment utilities for workflow canvas
 * Includes smart alignment that snaps to nearby nodes
 */

import { useCallback, useState } from 'react';

const SNAP_THRESHOLD = 50; // Distance in pixels to consider nodes "nearby"

const useNodeAlignment = (nodes, setNodes) => {
  const [alignmentGuides, setAlignmentGuides] = useState([]);

  /**
   * Show alignment guide temporarily
   */
  const showGuide = useCallback((type, position) => {
    setAlignmentGuides([{ type, position }]);
    setTimeout(() => setAlignmentGuides([]), 1000); // Hide after 1 second
  }, []);

  /**
   * Find the nearest node position for smart alignment
   */
  const findNearestPosition = useCallback((selectedNodeIds, axis, direction) => {
    const selectedNodes = nodes.filter(n => selectedNodeIds.includes(n.id));
    const otherNodes = nodes.filter(n => !selectedNodeIds.includes(n.id));
    
    if (otherNodes.length === 0) {
      // No other nodes, use absolute alignment
      if (direction === 'min') {
        return Math.min(...selectedNodes.map(n => n.position[axis]));
      } else {
        return Math.max(...selectedNodes.map(n => n.position[axis]));
      }
    }

    // Get the target position from selected nodes
    const targetPos = direction === 'min'
      ? Math.min(...selectedNodes.map(n => n.position[axis]))
      : Math.max(...selectedNodes.map(n => n.position[axis]));

    // Find nearby nodes within snap threshold
    const nearbyPositions = otherNodes
      .map(n => n.position[axis])
      .filter(pos => Math.abs(pos - targetPos) <= SNAP_THRESHOLD);

    if (nearbyPositions.length > 0) {
      // Snap to the nearest position
      return nearbyPositions.reduce((nearest, pos) => {
        return Math.abs(pos - targetPos) < Math.abs(nearest - targetPos) ? pos : nearest;
      });
    }

    // No nearby nodes, use absolute alignment
    return targetPos;
  }, [nodes]);

  /**
   * Align selected nodes to the left (with smart snapping)
   */
  const alignLeft = useCallback((selectedNodeIds) => {
    if (selectedNodeIds.length < 2) return;

    const targetX = findNearestPosition(selectedNodeIds, 'x', 'min');
    showGuide('vertical', targetX);

    setNodes(nds => nds.map(node => {
      if (selectedNodeIds.includes(node.id)) {
        return {
          ...node,
          position: { ...node.position, x: targetX }
        };
      }
      return node;
    }));
  }, [nodes, setNodes, findNearestPosition, showGuide]);

  /**
   * Align selected nodes to the right (with smart snapping)
   */
  const alignRight = useCallback((selectedNodeIds) => {
    if (selectedNodeIds.length < 2) return;

    const targetX = findNearestPosition(selectedNodeIds, 'x', 'max');
    showGuide('vertical', targetX);

    setNodes(nds => nds.map(node => {
      if (selectedNodeIds.includes(node.id)) {
        return {
          ...node,
          position: { ...node.position, x: targetX }
        };
      }
      return node;
    }));
  }, [nodes, setNodes, findNearestPosition, showGuide]);

  /**
   * Align selected nodes to the top (with smart snapping)
   */
  const alignTop = useCallback((selectedNodeIds) => {
    if (selectedNodeIds.length < 2) return;

    const targetY = findNearestPosition(selectedNodeIds, 'y', 'min');
    showGuide('horizontal', targetY);

    setNodes(nds => nds.map(node => {
      if (selectedNodeIds.includes(node.id)) {
        return {
          ...node,
          position: { ...node.position, y: targetY }
        };
      }
      return node;
    }));
  }, [nodes, setNodes, findNearestPosition, showGuide]);

  /**
   * Align selected nodes to the bottom (with smart snapping)
   */
  const alignBottom = useCallback((selectedNodeIds) => {
    if (selectedNodeIds.length < 2) return;

    const targetY = findNearestPosition(selectedNodeIds, 'y', 'max');
    showGuide('horizontal', targetY);

    setNodes(nds => nds.map(node => {
      if (selectedNodeIds.includes(node.id)) {
        return {
          ...node,
          position: { ...node.position, y: targetY }
        };
      }
      return node;
    }));
  }, [nodes, setNodes, findNearestPosition, showGuide]);

  /**
   * Align selected nodes to center horizontally
   */
  const alignCenterHorizontal = useCallback((selectedNodeIds) => {
    if (selectedNodeIds.length < 2) return;

    const selectedNodes = nodes.filter(n => selectedNodeIds.includes(n.id));
    const nodeWidth = 200;
    const avgX = selectedNodes.reduce((sum, n) => sum + n.position.x, 0) / selectedNodes.length;
    const centerX = avgX + nodeWidth / 2;

    setNodes(nds => nds.map(node => {
      if (selectedNodeIds.includes(node.id)) {
        return {
          ...node,
          position: { ...node.position, x: centerX - nodeWidth / 2 }
        };
      }
      return node;
    }));
  }, [nodes, setNodes]);

  /**
   * Align selected nodes to center vertically
   */
  const alignCenterVertical = useCallback((selectedNodeIds) => {
    if (selectedNodeIds.length < 2) return;

    const selectedNodes = nodes.filter(n => selectedNodeIds.includes(n.id));
    const nodeHeight = 80;
    const avgY = selectedNodes.reduce((sum, n) => sum + n.position.y, 0) / selectedNodes.length;
    const centerY = avgY + nodeHeight / 2;

    setNodes(nds => nds.map(node => {
      if (selectedNodeIds.includes(node.id)) {
        return {
          ...node,
          position: { ...node.position, y: centerY - nodeHeight / 2 }
        };
      }
      return node;
    }));
  }, [nodes, setNodes]);

  /**
   * Distribute selected nodes horizontally with equal spacing
   */
  const distributeHorizontal = useCallback((selectedNodeIds) => {
    if (selectedNodeIds.length < 3) return;

    const selectedNodes = nodes.filter(n => selectedNodeIds.includes(n.id))
      .sort((a, b) => a.position.x - b.position.x);
    
    const minX = selectedNodes[0].position.x;
    const maxX = selectedNodes[selectedNodes.length - 1].position.x;
    const spacing = (maxX - minX) / (selectedNodes.length - 1);

    setNodes(nds => nds.map(node => {
      const index = selectedNodes.findIndex(n => n.id === node.id);
      if (index !== -1 && index !== 0 && index !== selectedNodes.length - 1) {
        return {
          ...node,
          position: { ...node.position, x: minX + spacing * index }
        };
      }
      return node;
    }));
  }, [nodes, setNodes]);

  /**
   * Distribute selected nodes vertically with equal spacing
   */
  const distributeVertical = useCallback((selectedNodeIds) => {
    if (selectedNodeIds.length < 3) return;

    const selectedNodes = nodes.filter(n => selectedNodeIds.includes(n.id))
      .sort((a, b) => a.position.y - b.position.y);
    
    const minY = selectedNodes[0].position.y;
    const maxY = selectedNodes[selectedNodes.length - 1].position.y;
    const spacing = (maxY - minY) / (selectedNodes.length - 1);

    setNodes(nds => nds.map(node => {
      const index = selectedNodes.findIndex(n => n.id === node.id);
      if (index !== -1 && index !== 0 && index !== selectedNodes.length - 1) {
        return {
          ...node,
          position: { ...node.position, y: minY + spacing * index }
        };
      }
      return node;
    }));
  }, [nodes, setNodes]);

  return {
    alignLeft,
    alignRight,
    alignTop,
    alignBottom,
    alignCenterHorizontal,
    alignCenterVertical,
    distributeHorizontal,
    distributeVertical,
    alignmentGuides // Export guides for rendering
  };
};

export default useNodeAlignment;
