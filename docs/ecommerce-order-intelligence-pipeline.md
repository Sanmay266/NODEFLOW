# E-Commerce Order Intelligence Pipeline

## Overview

This workflow simulates a complete **automated e-commerce order processing and analytics system**. It takes a batch of raw order data, validates it, analyzes revenue and customer behavior, routes orders based on business tier (premium/standard/review), generates a formatted report, and finally produces a verification QR code.

It demonstrates branching logic, data transformation, mathematical operations, cryptographic hashing, and QR code generation — all within a single automated pipeline.

---

## Workflow Diagram (Node Execution Order)

```
[trigger-1]
    ↓
[code-analytics]          ← Generates synthetic order data
    ↓
[if-valid]                ← Validates if orders array is non-empty
    ├── false → [stop-empty]   ← Terminates pipeline if no orders
    └── true  ↓
[switch-tier]             ← Routes based on calculated revenue tier
    ├── premium → [set-premium]
    ├── standard → [set-standard]
    └── default → [set-review]
         ↓↓↓ (all merge into)
[merge-tiers]             ← Combines whichever branch executed
    ↓
[code-report]             ← Builds structured report object
    ↓
[split-orders]            ← Splits raw orders array for iteration
    │
    └── [wait-cool]       ← 1s pause (simulates processing delay)
    ↓
[text-transform]          ← Uppercases the report title
    ↓
[code-text-out]           ← Formats text analysis branch output
    │
    └── [math-revenue]    ← Applies 8% tax multiplier to revenue
         ↓
    [dt-report]           ← Stamps current datetime onto report
         ↓
    [code-math-out]       ← Finalizes math+date branch output
    ↓
[json-reshape]            ← Reshapes data to a clean summary array
    ↓
[crypto-hash]             ← Generates SHA-256 hash of the report
    ↓
[qr-report]               ← Generates QR code PNG (base64)
```

---

## Node-by-Node Reference

### 1. `trigger-1` — Manual Trigger
**Type:** `trigger`  
**Purpose:** Starts the workflow manually when you click "Run".  
**Output:**
```json
{
  "triggered": true,
  "timestamp": "2026-03-06T10:55:18.000Z"
}
```

---

### 2. `code-analytics` — Generate Order Data
**Type:** `code`  
**Purpose:** Runs a JavaScript snippet that generates an array of 10 synthetic e-commerce orders with varied products, amounts, statuses, and customer emails. It also computes analytics (total revenue, average order, top product).  
**Output:**
```json
{
  "orders": [
    { "id": 1, "product": "Widget Pro", "amount": 89.99, "status": "completed", "email": "alice@techcorp.com", "date": "2024-01-15" },
    { "id": 2, "product": "Gadget Plus", "amount": 249.99, "status": "completed", "email": "bob@startup.io", "date": "2024-01-15" },
    "... 8 more orders ..."
  ],
  "totalRevenue": 3179.93,
  "avgOrder": 454.28,
  "orderCount": 10,
  "completedCount": 7,
  "pendingCount": 2,
  "cancelledCount": 1,
  "topProduct": "Widget Pro",
  "batchId": "BATCH-2024-0115",
  "region": "North America",
  "currency": "USD"
}
```

---

### 3. `if-valid` — Validate Orders
**Type:** `if-else`  
**Purpose:** Checks whether the `orders` array exists and has at least one item. Uses the condition: `{{ $json.orders.length > 0 }}`.  
**Output (true branch):** Passes all data from `code-analytics` downstream unchanged.  
**Output (false branch):** Routes to `stop-empty`.

---

### 4. `stop-empty` — Stop on Empty Dataset
**Type:** `stop`  
**Purpose:** Terminates the execution if no orders were generated.  
**Output:** Execution stops; no further nodes run.

---

### 5. `code-analytics` (second part) → `switch-tier` — Revenue Tier Routing
**Type:** `switch`  
**Purpose:** Evaluates `totalRevenue` against tier thresholds and routes to the correct set node:
- **premium** — Revenue ≥ $3,000
- **standard** — Revenue $1,000–$2,999
- **default (review)** — Revenue < $1,000

**Output (for a $3,179.93 revenue run — premium path):**
```json
{
  "switchValue": 3179.93,
  "matchedCase": "premium",
  "outputs": { "premium": { ...all upstream data... } }
}
```

---

### 6. `set-premium` / `set-standard` / `set-review` — Tier Label Nodes
**Type:** `set`  
**Purpose:** Adds tier-specific metadata fields to the data object. Only **one** of these three nodes runs per execution (whichever branch the switch matched).

**`set-premium` output adds:**
```json
{
  "tier": "premium",
  "action": "Fast-track fulfillment",
  "priority": "high"
}
```

**`set-standard` output adds:**
```json
{
  "tier": "standard",
  "action": "Standard processing",
  "priority": "normal"
}
```

**`set-review` output adds:**
```json
{
  "tier": "review",
  "action": "Manual review required",
  "priority": "low"
}
```

All upstream fields (orders, revenue, etc.) are preserved alongside these new fields.

---

### 7. `merge-tiers` — Merge Branch Results
**Type:** `merge`  
**Purpose:** Collects the output from whichever tier branch executed. Since only one branch runs, it wraps the result in a `merged` array.  
**Output:**
```json
{
  "merged": [{ ...everything from the active tier set node... }],
  "inputCount": 1,
  "mergeMode": "append"
}
```

---

### 8. `code-report` — Build Report Object
**Type:** `code`  
**Purpose:** Picks specific fields from the merged data and constructs a clean, human-readable report object. Generates a `reportId` from the `batchId`.  
**Output:**
```json
{
  "title": "premium Revenue Report",
  "text": "premium Revenue Report - North America",
  "totalRevenue": 3179.93,
  "avgOrder": 454.28,
  "orderCount": 10,
  "completedCount": 7,
  "pendingCount": 2,
  "cancelledCount": 1,
  "topProduct": "Widget Pro",
  "tier": "premium",
  "priority": "high",
  "action": "Fast-track fulfillment",
  "batchId": "BATCH-2024-0115",
  "region": "North America",
  "currency": "USD",
  "orders": [ ...full 10-item array... ],
  "emailList": "alice@techcorp.com, bob@startup.io, ...",
  "reportId": "RPT-BATCH-2024-0115"
}
```

---

### 9. `split-orders` — Split Orders Array
**Type:** `split`  
**Purpose:** Splits the `orders` array into individual items so downstream nodes can iterate over each order independently.  
**Output:** An array of individual order objects (each like `{ id, product, amount, status, email, date }`).

---

### 10. `wait-cool` — Processing Delay
**Type:** `wait`  
**Purpose:** Pauses execution for **1 second** to simulate a real-world processing or API rate-limiting delay.  
**Output:** Passes through all upstream data unchanged after the 1-second pause.

---

### 11. `text-transform` — Uppercase Report Title
**Type:** `text-transform`  
**Purpose:** Applies `toUpperCase` to the report `text` field, and also runs a regex match to extract unique email domains from the `emailList`. The result is stored in `transformedText` and `_regex`.  
**Output:**
```json
{
  "transformedText": "PREMIUM REVENUE REPORT - NORTH AMERICA",
  "_regex": {
    "matches": ["@techcorp.com", "@startup.io", "@bigco.net", "..."],
    "count": 10,
    "pattern": "@([a-zA-Z0-9.-]+)",
    "matched": true
  }
}
```

---

### 12. `code-text-out` — Text Branch Finalizer
**Type:** `code`  
**Purpose:** Reads the `title` from the report and formats a small summary object indicating this output is from the "text-analysis" branch.  
**Output:**
```json
{
  "processedTitle": "premium Revenue Report",
  "titleLength": 23,
  "branch": "text-analysis"
}
```

---

### 13. `math-revenue` — Tax Calculation
**Type:** `math`  
**Purpose:** Multiplies `totalRevenue` by `1.08` to calculate revenue including 8% tax.  
**Output:**
```json
{
  "result": 3434.32,
  "operation": "multiply",
  "value": 1.08
}
```

---

### 14. `dt-report` — Timestamp the Report
**Type:** `date-time`  
**Purpose:** Generates the current UTC timestamp and attaches it to the output. Also carries forward the `result` from `math-revenue`.  
**Output:**
```json
{
  "original": "2026-03-06T10:55:24.519Z",
  "formatted": "2026-03-06 16:25:24",
  "iso": "2026-03-06T10:55:24.519Z",
  "timestamp": 1772794524,
  "result": 3434.32
}
```

---

### 15. `code-math-out` — Math Branch Finalizer
**Type:** `code`  
**Purpose:** Combines the tax-inclusive revenue and the report timestamp into a clean output object.  
**Output:**
```json
{
  "revenueWithTax": 3434.32,
  "reportDate": "2026-03-06 16:25:24",
  "reportIso": "2026-03-06T10:55:24.519Z",
  "branch": "math-date"
}
```

---

### 16. `json-reshape` — Summarize Report
**Type:** `json-transform`  
**Purpose:** Uses a JSONPath mapping to extract only the key summary fields from the full report and outputs a clean, minimal array with one summary object.  
**Output:**
```json
[
  {
    "title": "premium Revenue Report",
    "totalRevenue": 3179.93,
    "tier": "premium",
    "reportId": "RPT-BATCH-2024-0115",
    "batchId": "BATCH-2024-0115",
    "topProduct": "Widget Pro"
  }
]
```

---

### 17. `crypto-hash` — Generate Report Hash
**Type:** `crypto`  
**Purpose:** Computes a **SHA-256 hash** of the report JSON. This hash can act as a tamper-proof fingerprint — if the report data changes, the hash will be completely different.  
**Output:**
```json
{
  "success": true,
  "operation": "hash",
  "result": "73b91c4486827b954304f0b48a8183c6f35e6c657747ef70cb60dcb9bf809d36"
}
```

---

### 18. `qr-report` — Generate QR Code
**Type:** `qr-code`  
**Purpose:** Generates a 256×256 pixel QR code PNG image (as a base64 string) that encodes the URL `http://localhost:4000/api/health`. When scanned with a phone on the same network (using the PC's local IP), the URL loads the NodeFlow API health check page.  
**Output:**
```json
{
  "success": true,
  "operation": "generate",
  "format": "png",
  "qrcode": "iVBORw0KGgoAAAANSUhEUgAAAQA...",  // base64 PNG image
  "content": "http://localhost:4000/api/health",
  "size": 256
}
```

> **Note:** The `qrcode` field renders as a scannable image in the NodeFlow execution output panel. Click it to view full size, or use the Download button to save the PNG.

---

## Summary Table

| # | Node | Type | Purpose | Key Output Field |
|---|------|------|---------|-----------------|
| 1 | trigger-1 | trigger | Start pipeline | `triggered` |
| 2 | code-analytics | code | Generate order data | `orders`, `totalRevenue` |
| 3 | if-valid | if-else | Validate data exists | routes to true/false |
| 4 | stop-empty | stop | Abort if no orders | — |
| 5 | switch-tier | switch | Route by revenue tier | `matchedCase` |
| 6 | set-premium | set | Tag as Premium | `tier`, `action`, `priority` |
| 7 | set-standard | set | Tag as Standard | `tier`, `action`, `priority` |
| 8 | set-review | set | Tag for Review | `tier`, `action`, `priority` |
| 9 | merge-tiers | merge | Collect branch result | `merged[]` |
| 10 | code-report | code | Build full report | `reportId`, `emailList` |
| 11 | split-orders | split | Split for iteration | individual order objects |
| 12 | wait-cool | wait | 1s delay | (passthrough) |
| 13 | text-transform | text-transform | Uppercase title, extract domains | `transformedText`, `_regex` |
| 14 | code-text-out | code | Finalize text branch | `processedTitle`, `branch` |
| 15 | math-revenue | math | Revenue + 8% tax | `result` (3434.32) |
| 16 | dt-report | date-time | Stamp current time | `formatted`, `iso` |
| 17 | code-math-out | code | Finalize math branch | `revenueWithTax`, `reportDate` |
| 18 | json-reshape | json-transform | Minimal summary | clean summary array |
| 19 | crypto-hash | crypto | SHA-256 fingerprint | `result` (hash string) |
| 20 | qr-report | qr-code | QR code PNG | `qrcode` (base64 image) |
