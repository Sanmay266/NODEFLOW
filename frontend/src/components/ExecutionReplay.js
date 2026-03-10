/**
 * Execution Replay Component
 * Step-by-step execution replay with node inspection
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../utils/api';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle,
  XCircle,
  Clock,
  Zap,
  Eye,
  Code
} from 'lucide-react';

// Skeleton loading for execution replay
const ExecutionReplaySkeleton = () => (
  <div className="bg-white rounded-lg shadow-lg border border-gray-200 flex flex-col h-full">
    {/* Header skeleton */}
    <div className="flex items-center justify-between p-4 border-b border-gray-200">
      <div className="flex items-center gap-2">
        <div className="w-5 h-5 bg-gray-200 rounded animate-pulse" />
        <div className="h-5 w-32 bg-gray-200 rounded animate-pulse" />
      </div>
      <div className="w-6 h-6 bg-gray-100 rounded animate-pulse" />
    </div>
    
    {/* Controls skeleton */}
    <div className="p-4 border-b border-gray-200 bg-gray-50">
      <div className="flex items-center justify-center gap-2 mb-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="w-8 h-8 bg-gray-200 rounded-full animate-pulse" />
        ))}
      </div>
      <div className="h-2 bg-gray-200 rounded-full animate-pulse mb-2" />
      <div className="flex justify-between">
        <div className="h-3 w-16 bg-gray-100 rounded animate-pulse" />
        <div className="h-3 w-16 bg-gray-100 rounded animate-pulse" />
      </div>
    </div>
    
    {/* Timeline skeleton */}
    <div className="flex-1 overflow-y-auto p-4">
      <div className="h-4 w-32 bg-gray-200 rounded animate-pulse mb-3" />
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="p-3 rounded-lg border border-gray-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 bg-gray-200 rounded-full animate-pulse" />
                <div className="h-4 w-24 bg-gray-200 rounded animate-pulse" />
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3 w-12 bg-gray-100 rounded animate-pulse" />
                <div className="w-4 h-4 bg-gray-200 rounded animate-pulse" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const ExecutionReplay = ({ executionId, onClose, onNodeHighlight }) => {
  const [session, setSession] = useState(null);
  const [currentStep, setCurrentStep] = useState(null);
  const [allStates, setAllStates] = useState([]);
  const [selectedNode, setSelectedNode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState(1000);
  const sessionRef = useRef(null);

  const startReplaySession = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await api.executions.startReplay(executionId);
      setSession(result);
      sessionRef.current = result;
      
      const stepDetails = await api.executions.getReplayStep(result.sessionId);
      setCurrentStep(stepDetails);
      
      const states = await api.executions.getAllStates(result.sessionId);
      setAllStates(states.states || []);
      
      if (stepDetails.node && onNodeHighlight) {
        onNodeHighlight(stepDetails.node.nodeId);
      }
    } catch (err) {
      setError('Failed to start replay session');
      console.error('Replay error:', err);
    } finally {
      setLoading(false);
    }
  }, [executionId, onNodeHighlight]);

  const handleStepForward = useCallback(async () => {
    if (!sessionRef.current) return;
    try {
      const result = await api.executions.stepForward(sessionRef.current.sessionId);
      setCurrentStep(result);
      if (result.node && onNodeHighlight) {
        onNodeHighlight(result.node.nodeId);
      }
      if (result.status === 'completed') {
        setIsPlaying(false);
      }
    } catch (err) {
      console.error('Step forward error:', err);
    }
  }, [onNodeHighlight]);

  useEffect(() => {
    startReplaySession();
    return () => {
      if (sessionRef.current?.sessionId) {
        api.executions.endReplay(sessionRef.current.sessionId).catch(console.error);
      }
    };
  }, [startReplaySession]);

  useEffect(() => {
    let interval;
    if (isPlaying && session && currentStep?.currentStep < currentStep?.totalSteps) {
      interval = setInterval(() => {
        handleStepForward();
      }, playSpeed);
    }
    return () => clearInterval(interval);
  }, [isPlaying, session, currentStep, playSpeed, handleStepForward]);

  const handleStepBackward = async () => {
    if (!session) return;
    try {
      const result = await api.executions.stepBackward(session.sessionId);
      setCurrentStep(result);
      if (result.node && onNodeHighlight) {
        onNodeHighlight(result.node.nodeId);
      }
    } catch (err) {
      console.error('Step backward error:', err);
    }
  };

  const handleJumpToStep = async (step) => {
    if (!session) return;
    try {
      const result = await api.executions.jumpToStep(session.sessionId, step);
      setCurrentStep(result);
      if (result.node && onNodeHighlight) {
        onNodeHighlight(result.node.nodeId);
      }
    } catch (err) {
      console.error('Jump error:', err);
    }
  };

  const handleNodeClick = async (nodeId) => {
    if (!session) return;
    try {
      const nodeData = await api.executions.getNodeData(session.sessionId, nodeId);
      setSelectedNode(nodeData);
    } catch (err) {
      console.error('Get node data error:', err);
    }
  };

  const formatDuration = (ms) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  if (loading) {
    return <ExecutionReplaySkeleton />;
  }

  if (error) {
    return (
      <div className="p-6 text-center">
        <XCircle className="w-12 h-12 text-red-500 mx-auto mb-2" />
        <p className="text-red-600">{error}</p>
        <button
          onClick={startReplaySession}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-lg border border-gray-200 flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <Play className="text-green-600" size={20} />
          <h3 className="font-semibold text-gray-900">Execution Replay</h3>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X size={18} className="text-gray-500" />
          </button>
        )}
      </div>


      {/* Playback Controls */}
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center justify-center gap-2 mb-3">
          <button
            onClick={() => handleJumpToStep(0)}
            className="p-2 hover:bg-gray-200 rounded-full"
            title="Go to start"
          >
            <SkipBack size={18} />
          </button>
          <button
            onClick={handleStepBackward}
            disabled={currentStep?.currentStep === 0}
            className="p-2 hover:bg-gray-200 rounded-full disabled:opacity-50"
            title="Step backward"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className={`p-3 rounded-full ${isPlaying ? 'bg-orange-500 text-white' : 'bg-green-500 text-white'}`}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <button
            onClick={handleStepForward}
            disabled={currentStep?.status === 'completed'}
            className="p-2 hover:bg-gray-200 rounded-full disabled:opacity-50"
            title="Step forward"
          >
            <ChevronRight size={18} />
          </button>
          <button
            onClick={() => handleJumpToStep(currentStep?.totalSteps || 0)}
            className="p-2 hover:bg-gray-200 rounded-full"
            title="Go to end"
          >
            <SkipForward size={18} />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="relative">
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all duration-300"
              style={{ width: `${((currentStep?.currentStep || 0) / (currentStep?.totalSteps || 1)) * 100}%` }}
            />
          </div>
          <div className="flex justify-between mt-1 text-xs text-gray-500">
            <span>Step {currentStep?.currentStep || 0}</span>
            <span>{currentStep?.totalSteps || 0} total</span>
          </div>
        </div>

        {/* Speed Control */}
        <div className="flex items-center justify-center gap-2 mt-3">
          <span className="text-xs text-gray-500">Speed:</span>
          {[2000, 1000, 500, 250].map(speed => (
            <button
              key={speed}
              onClick={() => setPlaySpeed(speed)}
              className={`px-2 py-1 text-xs rounded ${playSpeed === speed ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
            >
              {speed === 2000 ? '0.5x' : speed === 1000 ? '1x' : speed === 500 ? '2x' : '4x'}
            </button>
          ))}
        </div>
      </div>

      {/* Current Node Info */}
      {currentStep?.node && (
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${currentStep.node.success ? 'bg-green-100' : 'bg-red-100'}`}>
              {currentStep.node.success ? (
                <CheckCircle className="text-green-600" size={20} />
              ) : (
                <XCircle className="text-red-600" size={20} />
              )}
            </div>
            <div className="flex-1">
              <h4 className="font-medium text-gray-900">{currentStep.node.nodeId}</h4>
              <div className="flex items-center gap-4 text-sm text-gray-500">
                <span className="flex items-center gap-1">
                  <Clock size={12} />
                  {formatDuration(currentStep.node.executionTime)}
                </span>
                {currentStep.node.fromCache && (
                  <span className="flex items-center gap-1 text-blue-600">
                    <Zap size={12} />
                    Cached
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => setSelectedNode(currentStep.node)}
              className="p-2 hover:bg-gray-100 rounded"
              title="View details"
            >
              <Eye size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Node Timeline */}
      <div className="flex-1 overflow-y-auto p-4">
        <h4 className="text-sm font-medium text-gray-700 mb-3">Execution Timeline</h4>
        <div className="space-y-2">
          {allStates.map((state, index) => (
            <button
              key={state.nodeId}
              onClick={() => {
                handleJumpToStep(index);
                handleNodeClick(state.nodeId);
              }}
              className={`w-full text-left p-3 rounded-lg border transition-colors ${
                currentStep?.currentStep === index
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 flex items-center justify-center text-xs font-medium bg-gray-100 rounded-full">
                    {index + 1}
                  </span>
                  <span className="font-medium text-sm">{state.nodeId}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">{formatDuration(state.executionTime)}</span>
                  {state.success ? (
                    <CheckCircle className="text-green-500" size={14} />
                  ) : (
                    <XCircle className="text-red-500" size={14} />
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Node Details Modal */}
      {selectedNode && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b">
              <h4 className="font-semibold flex items-center gap-2">
                <Code size={18} />
                Node: {selectedNode.nodeId}
              </h4>
              <button onClick={() => setSelectedNode(null)} className="p-1 hover:bg-gray-100 rounded">
                <X size={18} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[60vh]">
              <div className="space-y-4">
                <div>
                  <h5 className="text-sm font-medium text-gray-700 mb-2">Input Data</h5>
                  <pre className="bg-gray-900 text-green-400 p-3 rounded-md text-xs overflow-auto max-h-40">
                    {JSON.stringify(selectedNode.inputs, null, 2)}
                  </pre>
                </div>
                <div>
                  <h5 className="text-sm font-medium text-gray-700 mb-2">Output Data</h5>
                  <pre className="bg-gray-900 text-blue-400 p-3 rounded-md text-xs overflow-auto max-h-40">
                    {JSON.stringify(selectedNode.outputs, null, 2)}
                  </pre>
                </div>
                {selectedNode.error && (
                  <div>
                    <h5 className="text-sm font-medium text-red-700 mb-2">Error</h5>
                    <pre className="bg-red-50 text-red-600 p-3 rounded-md text-xs overflow-auto">
                      {selectedNode.error}
                    </pre>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500">Execution Time:</span>
                    <span className="ml-2 font-medium">{formatDuration(selectedNode.executionTime)}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">From Cache:</span>
                    <span className="ml-2 font-medium">{selectedNode.fromCache ? 'Yes' : 'No'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExecutionReplay;
