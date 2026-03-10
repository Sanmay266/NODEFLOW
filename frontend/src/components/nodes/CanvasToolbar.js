import React from 'react';
import {
    Play,
    Save,
    Download,
    Upload,
    PanelRight,
    FileOutput,
    Compass,
    Undo2,
    Redo2,
    RotateCcw
} from 'lucide-react';

/**
 * Canvas Toolbar Component
 * Extracted from ModernWorkflowCanvas for better modularity
 */
const CanvasToolbar = ({
    showPalette,
    showExecutionPanel,
    showCompass,
    compassHealth,
    onTogglePalette,
    onToggleExecutionPanel,
    onToggleCompass,
    onExecute,
    onSave,
    onExport,
    onImport,
    onUndo,
    onRedo,
    onReset,
    canUndo = false,
    canRedo = false
}) => {
    // Get health indicator color
    const getHealthColor = (score) => {
        if (!score && score !== 0) return '#9ca3af'; // gray
        if (score >= 90) return '#22c55e'; // green
        if (score >= 70) return '#eab308'; // yellow
        if (score >= 50) return '#f97316'; // orange
        return '#ef4444'; // red
    };
    return (
        <div style={{
            position: 'absolute',
            top: '16px',
            left: '16px',
            zIndex: 10,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: 'white',
            borderRadius: '8px',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            padding: '8px'
        }}>
            <button
                onClick={onTogglePalette}
                style={{
                    padding: '8px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    border: 'none',
                    background: showPalette ? '#eff6ff' : 'transparent',
                    color: showPalette ? '#2563eb' : 'inherit'
                }}
                title={showPalette ? "Hide Node Panel" : "Show Node Panel"}
            >
                <PanelRight size={18} />
            </button>

            <div style={{ width: '1px', height: '24px', backgroundColor: '#d1d5db' }} />

            <button
                onClick={onExecute}
                style={{
                    padding: '8px 12px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    backgroundColor: '#34c759',
                    color: 'white',
                    border: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: '500'
                }}
                title="Execute Workflow"
            >
                <Play size={18} />
                Execute
            </button>

            <button
                onClick={onSave}
                style={{ padding: '8px', borderRadius: '4px', cursor: 'pointer', border: 'none', background: 'transparent' }}
                title="Save Workflow (Ctrl+S)"
            >
                <Save size={18} />
            </button>

            <div style={{ width: '1px', height: '24px', backgroundColor: '#d1d5db' }} />

            {/* Undo/Redo buttons */}
            <button
                onClick={onUndo}
                disabled={!canUndo}
                style={{ 
                    padding: '8px', 
                    borderRadius: '4px', 
                    cursor: canUndo ? 'pointer' : 'not-allowed', 
                    border: 'none', 
                    background: 'transparent',
                    opacity: canUndo ? 1 : 0.5,
                    color: canUndo ? 'inherit' : '#9ca3af'
                }}
                title="Undo (Ctrl+Z)"
            >
                <Undo2 size={18} />
            </button>

            <button
                onClick={onRedo}
                disabled={!canRedo}
                style={{ 
                    padding: '8px', 
                    borderRadius: '4px', 
                    cursor: canRedo ? 'pointer' : 'not-allowed', 
                    border: 'none', 
                    background: 'transparent',
                    opacity: canRedo ? 1 : 0.5,
                    color: canRedo ? 'inherit' : '#9ca3af'
                }}
                title="Redo (Ctrl+Shift+Z)"
            >
                <Redo2 size={18} />
            </button>

            <div style={{ width: '1px', height: '24px', backgroundColor: '#d1d5db' }} />

            <button
                onClick={onExport}
                style={{ padding: '8px', borderRadius: '4px', cursor: 'pointer', border: 'none', background: 'transparent' }}
                title="Export Workflow"
            >
                <Download size={18} />
            </button>

            {/* Reset button */}
            {onReset && (
                <button
                    onClick={onReset}
                    style={{ 
                        padding: '8px', 
                        borderRadius: '4px', 
                        cursor: 'pointer', 
                        border: 'none', 
                        background: 'transparent'
                    }}
                    title="Reset Workflow"
                >
                    <RotateCcw size={18} />
                </button>
            )}

            <label style={{ padding: '8px', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center' }} title="Import Workflow">
                <Upload size={18} />
                <input
                    type="file"
                    accept=".json"
                    onChange={onImport}
                    style={{ display: 'none' }}
                />
            </label>

            <div style={{ width: '1px', height: '24px', backgroundColor: '#d1d5db' }} />

            {/* Output/Logs toggle button - Requirements 1.1 */}
            <button
                onClick={onToggleExecutionPanel}
                style={{
                    padding: '8px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    border: 'none',
                    background: showExecutionPanel ? '#eff6ff' : 'transparent',
                    color: showExecutionPanel ? '#2563eb' : 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                }}
                title={showExecutionPanel ? "Hide Output Panel" : "Show Output Panel"}
            >
                <FileOutput size={18} />
            </button>

            {/* Compass toggle with health indicator */}
            {onToggleCompass && (
                <>
                    <div style={{ width: '1px', height: '24px', backgroundColor: '#d1d5db' }} />
                    <button
                        onClick={onToggleCompass}
                        style={{
                            padding: '8px',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            border: 'none',
                            background: showCompass ? '#eef2ff' : 'transparent',
                            color: showCompass ? '#6366f1' : 'inherit',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            position: 'relative'
                        }}
                        title={showCompass ? "Hide Compass" : "Show Compass - Workflow Analysis"}
                    >
                        <Compass size={18} />
                        {compassHealth !== undefined && compassHealth !== null && (
                            <span style={{
                                fontSize: '10px',
                                fontWeight: '600',
                                color: getHealthColor(compassHealth),
                                minWidth: '20px'
                            }}>
                                {compassHealth}
                            </span>
                        )}
                        {/* Health dot indicator */}
                        <span style={{
                            position: 'absolute',
                            top: '4px',
                            right: '4px',
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            backgroundColor: getHealthColor(compassHealth)
                        }} />
                    </button>
                </>
            )}
        </div>
    );
};

// Wrap with React.memo to prevent unnecessary re-renders
// Only re-render when props actually change
export default React.memo(CanvasToolbar, (prevProps, nextProps) => {
    // Check all props for changes
    if (prevProps.showPalette !== nextProps.showPalette) return false;
    if (prevProps.showExecutionPanel !== nextProps.showExecutionPanel) return false;
    if (prevProps.showCompass !== nextProps.showCompass) return false;
    if (prevProps.compassHealth !== nextProps.compassHealth) return false;
    if (prevProps.canUndo !== nextProps.canUndo) return false;
    if (prevProps.canRedo !== nextProps.canRedo) return false;
    
    // Callbacks should be memoized in parent, so reference equality is fine
    if (prevProps.onTogglePalette !== nextProps.onTogglePalette) return false;
    if (prevProps.onToggleExecutionPanel !== nextProps.onToggleExecutionPanel) return false;
    if (prevProps.onToggleCompass !== nextProps.onToggleCompass) return false;
    if (prevProps.onExecute !== nextProps.onExecute) return false;
    if (prevProps.onSave !== nextProps.onSave) return false;
    if (prevProps.onExport !== nextProps.onExport) return false;
    if (prevProps.onImport !== nextProps.onImport) return false;
    if (prevProps.onUndo !== nextProps.onUndo) return false;
    if (prevProps.onRedo !== nextProps.onRedo) return false;
    if (prevProps.onReset !== nextProps.onReset) return false;
    
    // Skip re-render - props are equal
    return true;
});
