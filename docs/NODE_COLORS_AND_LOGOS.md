# Node Colors & Logos Reference

**Authentic brand colors and logos for all nodes**

## Brand Colors (Integrations)

### Google Apps
| Node | Color | Hex | Brand |
|------|-------|-----|-------|
| Google Sheets | Green | `#0F9D58` | Official Google Green |
| Gmail | Red/Yellow | `#EA4335` / `#FBBC04` | Official Gmail Colors |
| Google Drive | Blue/Yellow/Green | `#1976D2` / `#FFC107` / `#4CAF50` | Official Drive Colors |
| Google Calendar | Blue | `#1976D2` | Official Calendar Blue |

### Messaging Platforms
| Node | Color | Hex | Brand |
|------|-------|-----|-------|
| Slack | Aubergine | `#4A154B` | Official Slack Aubergine |
| Discord | Blurple | `#5865F2` | Official Discord Blurple |
| Telegram | Blue | `#0088CC` | Official Telegram Blue |
| WhatsApp | Green | `#25D366` | Official WhatsApp Green |

### Development & Productivity
| Node | Color | Hex | Brand |
|------|-------|-----|-------|
| GitHub | Black | `#181717` | Official GitHub Black |
| Notion | Black/White | `#000000` | Official Notion Black |
| Airtable | Yellow | `#FCB400` | Official Airtable Yellow |

### Payment & Communication
| Node | Color | Hex | Brand |
|------|-------|-----|-------|
| Stripe | Purple | `#635BFF` | Official Stripe Purple |
| Twilio | Red | `#F22F46` | Official Twilio Red |
| SendGrid | Blue | `#1A82E2` | Official SendGrid Blue |

## Processor Node Colors

| Node | Color | Hex | Purpose |
|------|-------|-----|---------|
| JSON Transform | Amber | `#F59E0B` | Data transformation |
| Code | Violet | `#8B5CF6` | Custom logic |
| Set | Blue | `#3B82F6` | Variable setting |
| Filter | Violet | `#8B5CF6` | Data filtering |
| Split | Blue | `#3B82F6` | Array splitting |
| Aggregate | Emerald | `#10B981` | Data aggregation |
| Merge | Cyan | `#06B6D4` | Data merging |

## Flow Control Colors

| Node | Color | Hex | Purpose |
|------|-------|-----|---------|
| If/Else | Violet | `#7C3AED` | Conditional branching |
| Switch | Purple | `#9333EA` | Multi-way branching |
| Loop | Indigo | `#6366F1` | Iteration |
| Wait | Slate | `#64748B` | Delay execution |

## Trigger Colors

| Node | Color | Hex | Purpose |
|------|-------|-----|---------|
| Webhook | Indigo | `#6366F1` | HTTP triggers |
| Manual | Emerald | `#10B981` | Manual execution |
| Schedule | Amber | `#F59E0B` | Cron scheduling |
| Email | Red | `#EF4444` | Email triggers |

## Action Colors

| Node | Color | Hex | Purpose |
|------|-------|-----|---------|
| HTTP Request | Blue | `#3B82F6` | API calls |
| Database | Emerald | `#10B981` | Database operations |

## Logo Design Principles

### 1. Brand Accuracy
- Use official brand colors from company style guides
- Maintain brand recognition
- Respect trademark guidelines

### 2. Visual Consistency
- All logos are 24x24px by default (scalable)
- SVG format for crisp rendering at any size
- Consistent stroke widths (2-3px)
- Proper padding and spacing

### 3. Accessibility
- High contrast ratios
- Clear at small sizes
- Recognizable shapes
- Color-blind friendly combinations

### 4. Technical Implementation
- Inline SVG components (no external files)
- React components for easy integration
- Size prop for flexibility
- No external dependencies

## Logo Components

### Google Apps Logos
```javascript
<GoogleSheetsLogo size={24} />  // Green spreadsheet with grid
<GmailLogo size={24} />         // Multi-color envelope
<GoogleDriveLogo size={24} />   // Triangle with brand colors
<GoogleCalendarLogo size={24} /> // Blue calendar with date
```

### Messaging Logos
```javascript
<SlackLogo size={24} />    // Colorful hashtag (4 colors)
<DiscordLogo size={24} />  // Purple game controller face
```

### Integration Logos
```javascript
<AirtableLogo size={24} />  // Layered blocks (yellow/blue/pink)
<NotionLogo size={24} />    // Black and white document
<GitHubLogo size={24} />    // Black octocat
```

### Processor Logos
```javascript
<CodeLogo size={24} />       // Purple terminal with code brackets
<TransformLogo size={24} />  // Orange/green boxes with arrow
<FilterLogo size={24} />     // Purple funnel
<SetLogo size={24} />        // Blue/purple/pink bars
<SplitLogo size={24} />      // One circle to three circles
```

## Color Palette Categories

### Primary Colors (Tailwind CSS)
- **Blue 500:** `#3B82F6` - Actions, HTTP, Set, Split
- **Emerald 500:** `#10B981` - Success, Database, Aggregate
- **Violet 500:** `#8B5CF6` - Logic, Code, Filter
- **Amber 500:** `#F59E0B` - Transform, Schedule
- **Red 500:** `#EF4444` - Errors, Email triggers

### Brand Colors (Official)
- **Slack Aubergine:** `#4A154B`
- **Discord Blurple:** `#5865F2`
- **GitHub Black:** `#181717`
- **Airtable Yellow:** `#FCB400`
- **Stripe Purple:** `#635BFF`
- **Twilio Red:** `#F22F46`
- **SendGrid Blue:** `#1A82E2`

### Google Colors (Official)
- **Google Green:** `#0F9D58` (Sheets)
- **Google Red:** `#EA4335` (Gmail)
- **Google Yellow:** `#FBBC04` (Drive)
- **Google Blue:** `#1976D2` (Calendar, Drive)

## Usage Guidelines

### Frontend (React Components)
```javascript
import { getNodeLogo } from './NodeLogos';

// Get logo for a node type
const logo = getNodeLogo('slack', 24);

// Use in component
<div className="node-icon">
  {logo}
</div>
```

### Backend (Metadata)
```javascript
getNodeMetadata() {
  return {
    name: 'Slack',
    icon: '💬',
    color: '#4A154B', // Official Slack Aubergine
    category: 'messaging'
  };
}
```

### CSS Styling
```css
/* Node with brand color */
.node-slack {
  background-color: #4A154B;
  border-color: #611f69;
}

/* Node hover state */
.node-slack:hover {
  background-color: #611f69;
}
```

## Fallback Icons (Lucide)

When logos are not available, use Lucide icons:

| Node Type | Lucide Icon | Color |
|-----------|-------------|-------|
| Webhook | `Webhook` | Indigo |
| HTTP | `Globe` | Blue |
| Database | `Database` | Emerald |
| Code | `Code` | Violet |
| Filter | `Filter` | Violet |
| Settings | `Settings` | Blue |
| Split | `Scissors` | Blue |
| Merge | `Merge` | Cyan |

## Color Accessibility

### Contrast Ratios (WCAG AA)
- All text on colored backgrounds: ≥ 4.5:1
- Large text on colored backgrounds: ≥ 3:1
- Icons on colored backgrounds: ≥ 3:1

### Color-Blind Friendly
- Avoid red/green only distinctions
- Use shapes and patterns in addition to color
- Provide text labels for all nodes
- Use high contrast borders

## Brand Compliance

### Trademark Usage
- Logos used for identification purposes only
- No modification of official brand logos
- Proper attribution in documentation
- Respect brand guidelines

### Fair Use
- Educational and functional use
- No implication of endorsement
- Clear distinction from official apps
- Proper trademark notices

## Future Additions

### Planned Logos
- Zapier
- Make (Integromat)
- Salesforce
- HubSpot
- Mailchimp
- Shopify
- WordPress
- Jira
- Trello
- Asana

### Custom Node Support
- Generic template for custom nodes
- Color picker for user-defined colors
- Icon library integration
- SVG upload support

## References

- [Slack Brand Guidelines](https://slack.com/brand-guidelines)
- [Discord Branding](https://discord.com/branding)
- [GitHub Logos](https://github.com/logos)
- [Google Brand Resource Center](https://about.google/brand-resource-center/)
- [Airtable Brand](https://airtable.com/brand)
- [Notion Brand](https://www.notion.so/brand)
- [Tailwind CSS Colors](https://tailwindcss.com/docs/customizing-colors)

---

**Last Updated:** December 12, 2024  
**Version:** 1.0  
**Total Nodes:** 26 (16 existing + 10 new)  
**Branded Logos:** 15  
**Color Palette:** 20+ colors
