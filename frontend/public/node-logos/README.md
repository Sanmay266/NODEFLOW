# Node Logos Directory

This directory contains logo images for all workflow nodes.

## File Naming Convention

Each logo file should be named exactly as the node type (lowercase, with hyphens).

## Required Logo Files

### Core Nodes (4 files)
- `trigger.svg` or `trigger.png` - Workflow trigger node
- `http-request.svg` - HTTP request node
- `webhook.svg` - Webhook receiver node
- `schedule.svg` - Scheduled execution node

### Data Processing (6 files)
- `json-transform.svg` - JSON transformation node
- `code.svg` - Custom code execution node
- `set.svg` - Set/update data node
- `filter.svg` - Filter data node
- `split.svg` - Split data into batches
- `aggregate.svg` - Aggregate/combine data

### Logic Nodes (3 files)
- `if-else.svg` - Conditional branching
- `switch.svg` - Multi-way branching
- `merge.svg` - Merge multiple branches

### Google Services (4 files)
- `google-sheets.svg` - Google Sheets integration
- `gmail.svg` - Gmail integration
- `google-drive.svg` - Google Drive integration
- `google-calendar.svg` - Google Calendar integration

### Messaging & Communication (2 files)
- `slack.svg` - Slack integration
- `discord.svg` - Discord integration

### Other Integrations (3 files)
- `github.svg` - GitHub integration
- `airtable.svg` - Airtable integration
- `notion.svg` - Notion integration

### Utilities (2 files)
- `database.svg` - Database operations
- `delay.svg` - Delay/wait node

## Image Specifications

### Preferred Format: SVG
- Scalable vector graphics
- Small file size
- Crisp at any resolution
- Transparent background

### Alternative Format: PNG
- Size: 64x64 or 128x128 pixels
- Transparent background
- High quality (no compression artifacts)

## Total Files Needed: 24 logos

Once you've added all the logo files here, the application will automatically use them instead of emoji icons.

## How to Add Logos

1. Save your logo files with the exact names listed above
2. Copy them to this directory: `frontend/public/node-logos/`
3. Restart the development server to see the changes
4. The logos will appear in:
   - Node Palette (sidebar)
   - Workflow Canvas (nodes)
   - Templates page
   - Any other places nodes are displayed

## Fallback Behavior

If a logo file is missing, the application will fall back to using:
1. Lucide React icons (current implementation)
2. Emoji icons (if icons are not available)

This ensures the app continues to work even if some logos are missing.
