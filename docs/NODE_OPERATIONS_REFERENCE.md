# Node Operations Quick Reference

This guide provides a quick reference for all operations available in the upgraded GitHub, Airtable, Telegram, and WhatsApp nodes.

---

## 🐙 GitHub Node Operations

### Issue Operations
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `createIssue` | Create a new issue | `title` | `body`, `labels`, `assignees` |
| `updateIssue` | Update existing issue | `issueNumber` | `title`, `body`, `state`, `labels`, `assignees` |
| `getIssue` | Get issue details | `issueNumber` | - |
| `listIssues` | List repository issues | - | `state`, `labels` |

### Pull Request Operations
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `createPR` | Create pull request | `title`, `head` | `body`, `base` |
| `updatePR` | Update pull request | `prNumber` | `title`, `body`, `state`, `base` |
| `mergePR` | Merge pull request | `prNumber` | `commitTitle`, `commitMessage`, `mergeMethod` |
| `listPRs` | List pull requests | - | `state`, `head`, `base` |

### Comment Operations
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `addComment` | Add comment to issue/PR | `issueNumber`, `body` | - |
| `editComment` | Edit existing comment | `commentId`, `body` | - |
| `deleteComment` | Delete comment | `commentId` | - |

### File Operations
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `createFile` | Create file in repo | `filePath`, `content` | `commitMessage`, `branch` |
| `updateFile` | Update existing file | `filePath`, `content`, `sha` | `commitMessage`, `branch` |
| `deleteFile` | Delete file | `filePath`, `sha` | `commitMessage`, `branch` |
| `getFile` | Get file content | `filePath` | `branch` |

### Release Operations
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `createRelease` | Create new release | `tagName` | `releaseName`, `body`, `draft`, `prerelease` |
| `updateRelease` | Update release | `releaseId` | `tagName`, `releaseName`, `body`, `draft`, `prerelease` |
| `deleteRelease` | Delete release | `releaseId` | - |
| `listReleases` | List all releases | - | - |

### Review Operations
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `listReviews` | List PR reviews | `prNumber` | - |
| `createReview` | Create PR review | `prNumber` | `body`, `event` (APPROVE/REQUEST_CHANGES/COMMENT) |

### Other Operations
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `getRepo` | Get repository info | - | - |
| `getUser` | Get user information | `username` | - |

---

## 📊 Airtable Node Operations

| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `append` | Append record to table | `fields` | `typecast` |
| `create` | Create new record | `fields` | `typecast` |
| `delete` | Delete record | `recordId` | - |
| `get` | Get single record | `recordId` | - |
| `list` | List all records | - | `filterFormula`, `maxRecords` |
| `search` | Advanced search | - | `filterFormula`, `maxRecords`, `sort`, `view`, `fields` |
| `update` | Update record | `recordId`, `fields` | - |

### Search Operation Details
```javascript
{
  operation: 'search',
  filterFormula: 'AND({Status}="Active", {Priority}="High")',
  sort: [
    { field: 'Created', direction: 'desc' },
    { field: 'Priority', direction: 'asc' }
  ],
  view: 'Active Tasks',
  fields: ['Name', 'Status', 'Priority'],
  maxRecords: 100
}
```

---

## 📱 Telegram Node Operations

### Message Operations
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `sendMessage` | Send text message | `message` | `parseMode`, `disableWebPagePreview`, `disableNotification` |
| `sendPhoto` | Send photo | `photoUrl` | `caption`, `parseMode`, `disableNotification` |
| `sendDocument` | Send document | `documentUrl` | `caption`, `parseMode`, `disableNotification` |
| `sendAnimation` | Send GIF animation | `animationUrl` | `caption`, `parseMode`, `disableNotification` |
| `sendAudio` | Send audio file | `audioUrl` | `caption`, `parseMode`, `disableNotification` |
| `sendVideo` | Send video | `videoUrl` | `caption`, `parseMode`, `disableNotification` |
| `sendSticker` | Send sticker | `stickerUrl` | `disableNotification` |
| `sendLocation` | Send location | `latitude`, `longitude` | `disableNotification` |
| `sendContact` | Send contact | `phoneNumber`, `firstName` | `lastName`, `disableNotification` |
| `sendPoll` | Send poll | `question`, `options` | `isAnonymous`, `pollType`, `allowsMultipleAnswers` |

### Message Management
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `editMessageText` | Edit message | `messageId`, `message` | `parseMode` |
| `deleteMessage` | Delete message | `messageId` | - |
| `pinChatMessage` | Pin message | `messageId` | `disableNotification` |
| `unpinChatMessage` | Unpin message | - | `messageId` |

### Chat Operations
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `getChat` | Get chat info | - | - |
| `getChatAdministrators` | List admins | - | - |
| `getChatMember` | Get member info | `userId` | - |
| `getChatMemberCount` | Count members | - | - |
| `leaveChat` | Leave chat | - | - |
| `setChatTitle` | Set chat title | `title` | - |
| `setChatDescription` | Set description | - | `description` |

### File Operations
| Operation | Description | Required Fields | Optional Fields |
|-----------|-------------|----------------|-----------------|
| `getFile` | Get file info | `fileId` | - |

---

## 💬 WhatsApp Node Operations

### Message Types

#### Text Message
```javascript
{
  messageType: 'text',
  message: 'Hello {{inputs.name}}!',
  previewUrl: true  // Enable URL preview
}
```

#### Template Message
```javascript
{
  messageType: 'template',
  templateName: 'welcome_message',
  templateLanguage: 'en',
  templateParameters: ['John', 'Premium']
}
```

#### Media Message
```javascript
{
  messageType: 'media',
  mediaType: 'image',  // image, document, audio, video
  mediaUrl: 'https://example.com/image.jpg',
  message: 'Check this out!'  // Caption
}
```

#### Location Message
```javascript
{
  messageType: 'location',
  latitude: 37.7749,
  longitude: -122.4194,
  locationName: 'San Francisco',
  locationAddress: 'California, USA'
}
```

#### Contacts Message
```javascript
{
  messageType: 'contacts',
  contacts: [
    {
      name: { formatted_name: 'John Doe' },
      phones: [{ phone: '+1234567890' }],
      emails: [{ email: 'john@example.com' }]
    }
  ]
}
```

#### Interactive Message (Buttons)
```javascript
{
  messageType: 'interactive',
  interactive: {
    type: 'button',
    body: { text: 'Choose an option:' },
    action: {
      buttons: [
        { type: 'reply', reply: { id: '1', title: 'Yes' }},
        { type: 'reply', reply: { id: '2', title: 'No' }},
        { type: 'reply', reply: { id: '3', title: 'Maybe' }}
      ]
    }
  }
}
```

#### Interactive Message (List)
```javascript
{
  messageType: 'interactive',
  interactive: {
    type: 'list',
    header: { type: 'text', text: 'Menu' },
    body: { text: 'Select an option' },
    action: {
      button: 'View Options',
      sections: [
        {
          title: 'Section 1',
          rows: [
            { id: '1', title: 'Option 1', description: 'Description 1' },
            { id: '2', title: 'Option 2', description: 'Description 2' }
          ]
        }
      ]
    }
  }
}
```

#### Reaction Message
```javascript
{
  messageType: 'reaction',
  messageId: 'wamid.xxx',
  emoji: '👍'
}
```

### Provider-Specific Notes

#### Twilio
- Supports: text, media, template
- Requires: `fromNumber`, `apiKey` (Account SID), `apiSecret` (Auth Token)

#### WhatsApp Business API
- Supports: All message types
- Requires: `phoneNumberId`, `apiKey` (Access Token)

#### Green API
- Supports: text, media
- Requires: `apiKey` (Instance ID), `apiSecret` (API Token)

---

## Common Patterns

### Dynamic Content with Templates
All nodes support template variables:
```javascript
// Use input data
message: 'Hello {{inputs.name}}, your order {{inputs.orderId}} is ready!'

// Use context data
message: 'Status: {{context.status}}'

// Nested values
message: 'User: {{inputs.user.name}}, Email: {{inputs.user.email}}'
```

### Error Handling
All nodes have error ports for handling failures:
```javascript
// Success output goes to main port
// Errors go to error port
// Configure retry logic in retryConfig
```

### Retry Configuration
```javascript
retryConfig: {
  maxRetries: 3,
  retryDelay: 1000,
  backoffMultiplier: 2
}
```

---

## API Rate Limits

### GitHub
- 5,000 requests/hour (authenticated)
- 60 requests/hour (unauthenticated)

### Airtable
- 5 requests/second per base
- Use pagination for large datasets

### Telegram
- 30 messages/second per bot
- 20 messages/minute per chat

### WhatsApp
- Varies by provider
- Twilio: Based on account tier
- WhatsApp Business: 1,000 messages/day (free tier)

---

## Best Practices

### GitHub
1. Use specific branches for file operations
2. Always provide meaningful commit messages
3. Use reviews for PR approval workflows
4. Cache repository data when possible

### Airtable
1. Use views to pre-filter data
2. Limit fields in search operations
3. Use typecast for automatic type conversion
4. Implement pagination for large tables

### Telegram
1. Use silent messages for non-urgent notifications
2. Implement message editing for status updates
3. Use polls for user feedback
4. Handle chat member permissions

### WhatsApp
1. Use templates for business messages
2. Implement interactive messages for user choices
3. Handle message status callbacks
4. Respect user opt-out preferences

---

## Troubleshooting

### GitHub
- **401 Unauthorized**: Check token permissions
- **404 Not Found**: Verify owner/repo names
- **422 Validation Failed**: Check required fields

### Airtable
- **Invalid filter formula**: Check Airtable formula syntax
- **Record not found**: Verify record ID
- **Field not found**: Check field names (case-sensitive)

### Telegram
- **Bad Request**: Verify chat ID format
- **Message too long**: Split into multiple messages
- **Bot blocked**: User blocked the bot

### WhatsApp
- **Template not approved**: Submit template for approval
- **Invalid phone number**: Use E.164 format (+1234567890)
- **Media upload failed**: Check URL accessibility

---

## Additional Resources

- [GitHub API Documentation](https://docs.github.com/en/rest)
- [Airtable API Documentation](https://airtable.com/developers/web/api/introduction)
- [Telegram Bot API Documentation](https://core.telegram.org/bots/api)
- [WhatsApp Business API Documentation](https://developers.facebook.com/docs/whatsapp)

---

*Last Updated: December 2024*
*Version: 2.0*
