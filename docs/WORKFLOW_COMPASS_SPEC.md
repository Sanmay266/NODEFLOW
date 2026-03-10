# Workflow Compass - Technical Specification

## Overview

**Workflow Compass** = Static Analyzer + Runtime Inspector + LLM Reasoner

A deep workflow intelligence system that understands, analyzes, and improves workflows - not a chatbot or summary tool.

---

## Core Capabilities

### 1. 📖 Explain Workflows in Plain English
- Generate human-readable descriptions of what a workflow does
- Explain data flow between nodes
- Describe trigger conditions and expected outcomes
- Document edge cases and branching logic

### 2. 🔍 Detect Logical + Operational Issues
- **Static Analysis:** Find issues before execution
  - Unreachable nodes (dead code)
  - Missing required configurations
  - Type mismatches between connected nodes
  - Circular dependencies
  - Unhandled error paths
- **Runtime Analysis:** Find issues from execution history
  - Frequent failure points
  - Timeout patterns
  - Data validation failures
  - Rate limit violations

### 3. 🎯 Simulate Execution Paths
- Dry-run workflow with sample data
- Trace all possible execution paths
- Identify which branches execute under what conditions
- Predict outputs without actual API calls

### 4. 💡 Suggest Structural Improvements
- Recommend node consolidation
- Suggest parallel execution opportunities
- Identify redundant operations
- Propose error handling additions
- Recommend caching opportunities

### 5. ⚠️ Flag Scalability & Reliability Risks
- Identify bottlenecks (slow nodes, sequential when parallel possible)
- Flag missing retry logic
- Detect potential memory issues (large data without batching)
- Warn about external API dependencies
- Rate limit risk assessment

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    WORKFLOW COMPASS                          │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │
│  │   STATIC     │  │   RUNTIME    │  │     LLM      │       │
│  │  ANALYZER    │  │  INSPECTOR   │  │   REASONER   │       │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘       │
│         │                 │                 │                │
│         ▼                 ▼                 ▼                │
│  ┌─────────────────────────────────────────────────────┐    │
│  │              COMPASS INTELLIGENCE ENGINE             │    │
│  │                                                      │    │
│  │  • Graph Analysis    • Pattern Detection            │    │
│  │  • Data Contract     • Anomaly Detection            │    │
│  │    Inference         • Trend Analysis               │    │
│  │  • Path Simulation   • Natural Language Gen         │    │
│  └─────────────────────────────────────────────────────┘    │
│                           │                                  │
│                           ▼                                  │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                  COMPASS OUTPUT                      │    │
│  │                                                      │    │
│  │  • Workflow Explanation    • Issue Reports          │    │
│  │  • Execution Simulation    • Improvement Suggestions│    │
│  │  • Risk Assessment         • Performance Insights   │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Data Inputs

### 1. Workflow Graph
```javascript
{
  nodes: [...],           // Node definitions
  connections: [...],     // Edge definitions
  metadata: {
    created_at,
    updated_at,
    version,
    author
  }
}
```

### 2. Data Contracts (Inferred)
```javascript
{
  nodeId: {
    expectedInputs: {
      fieldName: { type, required, source }
    },
    producedOutputs: {
      fieldName: { type, nullable }
    }
  }
}
```

### 3. Execution History
```javascript
{
  executions: [
    {
      id,
      status,
      duration,
      nodeResults: {
        nodeId: { success, duration, error, outputSize }
      },
      triggerData,
      timestamp
    }
  ]
}
```

### 4. Failure Traces
```javascript
{
  failures: [
    {
      executionId,
      nodeId,
      errorType,
      errorMessage,
      stackTrace,
      inputData,
      timestamp
    }
  ]
}
```

### 5. Performance Metrics
```javascript
{
  nodeMetrics: {
    nodeId: {
      avgDuration,
      p95Duration,
      successRate,
      cacheHitRate,
      executionCount
    }
  },
  workflowMetrics: {
    avgDuration,
    successRate,
    executionsPerDay
  }
}
```

---

## Implementation

### Backend Services

#### 1. StaticAnalyzer.js
```javascript
class StaticAnalyzer {
  // Graph structure analysis
  analyzeGraph(workflow) {}
  
  // Find unreachable nodes
  findDeadCode(workflow) {}
  
  // Validate node configurations
  validateConfigurations(workflow) {}
  
  // Check data type compatibility
  checkTypeCompatibility(workflow) {}
  
  // Detect circular dependencies
  detectCycles(workflow) {}
  
  // Find unhandled error paths
  findUnhandledErrors(workflow) {}
  
  // Infer data contracts between nodes
  inferDataContracts(workflow) {}
}
```

#### 2. RuntimeInspector.js
```javascript
class RuntimeInspector {
  // Analyze execution history
  analyzeExecutionHistory(workflowId, executions) {}
  
  // Identify failure patterns
  identifyFailurePatterns(failures) {}
  
  // Detect performance anomalies
  detectPerformanceAnomalies(metrics) {}
  
  // Find timeout patterns
  findTimeoutPatterns(executions) {}
  
  // Analyze data validation failures
  analyzeValidationFailures(failures) {}
  
  // Calculate reliability metrics
  calculateReliabilityMetrics(executions) {}
}
```

#### 3. ExecutionSimulator.js
```javascript
class ExecutionSimulator {
  // Dry-run with sample data
  simulate(workflow, sampleInput) {}
  
  // Trace all possible paths
  traceAllPaths(workflow) {}
  
  // Predict branch outcomes
  predictBranches(workflow, input) {}
  
  // Estimate execution time
  estimateExecutionTime(workflow, metrics) {}
  
  // Generate sample outputs
  generateSampleOutputs(workflow, input) {}
}
```

#### 4. LLMReasoner.js
```javascript
class LLMReasoner {
  // Generate workflow explanation
  async explainWorkflow(workflow, analysis) {}
  
  // Suggest improvements
  async suggestImprovements(workflow, issues, metrics) {}
  
  // Generate issue descriptions
  async describeIssues(issues) {}
  
  // Answer workflow questions
  async answerQuestion(workflow, question, context) {}
  
  // Generate documentation
  async generateDocumentation(workflow) {}
}
```

#### 5. WorkflowCompass.js (Main Service)
```javascript
class WorkflowCompass {
  constructor() {
    this.staticAnalyzer = new StaticAnalyzer();
    this.runtimeInspector = new RuntimeInspector();
    this.simulator = new ExecutionSimulator();
    this.reasoner = new LLMReasoner();
  }

  // Full compass analysis
  async analyze(workflowId) {
    const workflow = await this.loadWorkflow(workflowId);
    const executions = await this.loadExecutions(workflowId);
    const metrics = await this.loadMetrics(workflowId);
    
    // Static analysis
    const staticIssues = this.staticAnalyzer.analyzeGraph(workflow);
    const dataContracts = this.staticAnalyzer.inferDataContracts(workflow);
    
    // Runtime analysis
    const runtimeIssues = this.runtimeInspector.analyzeExecutionHistory(workflowId, executions);
    const failurePatterns = this.runtimeInspector.identifyFailurePatterns(executions);
    
    // Simulation
    const paths = this.simulator.traceAllPaths(workflow);
    
    // LLM reasoning
    const explanation = await this.reasoner.explainWorkflow(workflow, { staticIssues, dataContracts });
    const suggestions = await this.reasoner.suggestImprovements(workflow, [...staticIssues, ...runtimeIssues], metrics);
    
    return {
      explanation,
      issues: {
        static: staticIssues,
        runtime: runtimeIssues,
        failurePatterns
      },
      dataContracts,
      executionPaths: paths,
      suggestions,
      risks: this.assessRisks(workflow, metrics, staticIssues)
    };
  }

  // Quick explain (no LLM, fast)
  quickExplain(workflow) {}
  
  // Detect issues only
  detectIssues(workflowId) {}
  
  // Simulate specific path
  simulatePath(workflowId, input) {}
  
  // Get improvement suggestions
  getSuggestions(workflowId) {}
  
  // Assess risks
  assessRisks(workflow, metrics, issues) {}
}
```

---

## API Endpoints

```
POST /api/compass/analyze/:workflowId
  - Full compass analysis

GET /api/compass/explain/:workflowId
  - Plain English explanation

GET /api/compass/issues/:workflowId
  - All detected issues

POST /api/compass/simulate/:workflowId
  - Simulate with sample input
  Body: { input: {...} }

GET /api/compass/suggestions/:workflowId
  - Improvement suggestions

GET /api/compass/risks/:workflowId
  - Scalability & reliability risks

GET /api/compass/contracts/:workflowId
  - Inferred data contracts

POST /api/compass/ask/:workflowId
  - Ask a question about the workflow
  Body: { question: "..." }
```

---

## Issue Types

### Static Issues
| Code | Issue | Severity |
|------|-------|----------|
| S001 | Unreachable node | Warning |
| S002 | Missing required config | Error |
| S003 | Type mismatch | Error |
| S004 | Circular dependency | Error |
| S005 | Unhandled error path | Warning |
| S006 | Unused output | Info |
| S007 | Missing credential | Error |
| S008 | Invalid expression | Error |

### Runtime Issues
| Code | Issue | Severity |
|------|-------|----------|
| R001 | Frequent failures (>20%) | Error |
| R002 | Timeout pattern | Warning |
| R003 | Rate limit violations | Warning |
| R004 | Data validation failures | Warning |
| R005 | Memory spikes | Warning |
| R006 | Slow node (>10s avg) | Info |

### Risk Flags
| Code | Risk | Impact |
|------|------|--------|
| K001 | No error handling | High |
| K002 | No retry logic | Medium |
| K003 | Sequential bottleneck | Medium |
| K004 | Large data without batching | High |
| K005 | External API single point of failure | High |
| K006 | No timeout configured | Medium |
| K007 | Credential expiration risk | Medium |

---

## LLM Prompts

### Workflow Explanation Prompt
```
You are a workflow analyst. Given the following workflow structure and analysis:

WORKFLOW:
{workflow_json}

DATA CONTRACTS:
{contracts_json}

STATIC ANALYSIS:
{static_analysis}

Generate a clear, concise explanation of:
1. What this workflow does (2-3 sentences)
2. How data flows through the workflow
3. What triggers it and what outputs it produces
4. Any notable logic or branching

Use plain English. No technical jargon unless necessary.
```

### Improvement Suggestions Prompt
```
You are a workflow optimization expert. Given:

WORKFLOW:
{workflow_json}

DETECTED ISSUES:
{issues_json}

PERFORMANCE METRICS:
{metrics_json}

Suggest specific, actionable improvements:
1. How to fix each issue
2. Performance optimizations
3. Reliability improvements
4. Structural changes

Be specific. Reference node IDs. Explain why each change helps.
```

---

## Frontend Components

### CompassPanel.js
- Sidebar panel showing compass insights
- Tabs: Explain | Issues | Simulate | Suggest | Risks

### CompassOverlay.js
- Visual overlay on canvas showing:
  - Issue markers on nodes
  - Data flow annotations
  - Risk indicators

### SimulationView.js
- Interactive path simulation
  - Input editor
  - Step-by-step execution preview
  - Branch prediction visualization

---

## Implementation Phases

### Phase 1: Static Analyzer (Week 1)
- Graph analysis
- Dead code detection
- Configuration validation
- Type compatibility checking
- Data contract inference

### Phase 2: Runtime Inspector (Week 1)
- Execution history analysis
- Failure pattern detection
- Performance anomaly detection
- Reliability metrics

### Phase 3: Execution Simulator (Week 2)
- Path tracing
- Dry-run simulation
- Branch prediction
- Output estimation

### Phase 4: LLM Reasoner (Week 2)
- OpenAI/Claude integration
- Explanation generation
- Suggestion generation
- Question answering

### Phase 5: Frontend UI (Week 3)
- Compass panel
- Canvas overlays
- Simulation view
- Issue markers

---

## LLM Provider Options

| Provider | Cost | Quality | Speed |
|----------|------|---------|-------|
| OpenAI GPT-4 | $0.03/1K tokens | Best | Medium |
| OpenAI GPT-3.5 | $0.002/1K tokens | Good | Fast |
| Claude 3 Haiku | $0.00025/1K tokens | Good | Fast |
| Claude 3 Sonnet | $0.003/1K tokens | Great | Medium |
| Local (Ollama) | Free | Varies | Slow |

**Recommendation:** Start with GPT-3.5 or Claude Haiku for cost efficiency, upgrade to GPT-4/Sonnet for complex workflows.

---

## Differentiator Summary

| Feature | n8n | Zapier | Make | NodeFlow Compass |
|---------|-----|--------|------|------------------|
| Workflow explanation | ❌ | ❌ | ❌ | ✅ |
| Static analysis | Basic | ❌ | Basic | ✅ Deep |
| Runtime analysis | ❌ | ❌ | ❌ | ✅ |
| Path simulation | ❌ | ❌ | ❌ | ✅ |
| AI suggestions | ❌ | ❌ | ❌ | ✅ |
| Risk assessment | ❌ | ❌ | ❌ | ✅ |
| Data contract inference | ❌ | ❌ | ❌ | ✅ |

**This is a genuine differentiator that no competitor has.**
