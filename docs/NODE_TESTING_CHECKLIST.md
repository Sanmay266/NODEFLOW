# Node Testing Checklist

This document provides comprehensive testing checklists for all upgraded nodes.

---

## 🐙 GitHub Node Testing

### Prerequisites
- [ ] GitHub account with repository access
- [ ] Personal Access Token with appropriate scopes:
  - `repo` - Full repository access
  - `admin:org` - Organization access (if testing org repos)
  - `user` - User information access

### Issue Operations

#### Create Issue
- [ ] Create issue with title only
- [ ] Create issue with title and body
- [ ] Create issue with labels
- [ ] Create issue with assignees
- [ ] Verify issue appears in GitHub
- [ ] Check issue number in response

#### Update Issue
- [ ] Update issue title
- [ ] Update issue body
- [ ] Change issue state (open/closed)
- [ ] Add/remove labels
- [ ] Add/remove assignees
- [ ] Verify changes in GitHub

#### Get Issue
- [ ] Get existing issue by number
- [ ] Verify all fields returned
- [ ] Test with non-existent issue (should error)

#### List Issues
- [ ] List all issues
- [ ] Filter by state (open/closed/all)
- [ ] Filter by labels
- [ ] Verify pagination

### Pull Request Operations

#### Create PR
- [ ] Create PR with title and head branch
- [ ] Create PR with body
- [ ] Specify base branch
- [ ] Verify PR appears in GitHub
- [ ] Check PR number in response

#### Update PR
- [ ] Update PR title
- [ ] Update PR body
- [ ] Change PR state
- [ ] Change base branch
- [ ] Verify changes in GitHub

#### Merge PR
- [ ] Merge with default method
- [ ] Merge with squash
- [ ] Merge with rebase
- [ ] Add commit title
- [ ] Add commit message
- [ ] Verify merge in GitHub

#### List PRs
- [ ] List all PRs
- [ ] Filter by state
- [ ] Filter by head branch
- [ ] Filter by base branch

### Comment Operations

#### Add Comment
- [ ] Add comment to issue
- [ ] Add comment to PR
- [ ] Use template variables
- [ ] Verify comment appears

#### Edit Comment
- [ ] Edit existing comment
- [ ] Change comment text
- [ ] Verify edit in GitHub

#### Delete Comment
- [ ] Delete comment
- [ ] Verify deletion in GitHub
- [ ] Test with non-existent comment (should error)

### File Operations

#### Create File
- [ ] Create file in default branch
- [ ] Create file in specific branch
- [ ] Add commit message
- [ ] Verify file in GitHub
- [ ] Check SHA in response

#### Update File
- [ ] Update existing file
- [ ] Provide correct SHA
- [ ] Change branch
- [ ] Verify update in GitHub

#### Delete File
- [ ] Delete file with correct SHA
- [ ] Specify branch
- [ ] Verify deletion in GitHub

#### Get File
- [ ] Get file from default branch
- [ ] Get file from specific branch
- [ ] Verify content decoding
- [ ] Check decodedContent field

### Release Operations

#### Create Release
- [ ] Create release with tag
- [ ] Add release name
- [ ] Add release body
- [ ] Create as draft
- [ ] Create as prerelease
- [ ] Verify release in GitHub

#### Update Release
- [ ] Update release name
- [ ] Update release body
- [ ] Change draft status
- [ ] Change prerelease status

#### Delete Release
- [ ] Delete release by ID
- [ ] Verify deletion in GitHub

#### List Releases
- [ ] List all releases
- [ ] Verify release data

### Review Operations

#### List Reviews
- [ ] List reviews for PR
- [ ] Verify review data

#### Create Review
- [ ] Create comment review
- [ ] Create approval review
- [ ] Create request changes review
- [ ] Add review body
- [ ] Verify review in GitHub

### Other Operations

#### Get Repository
- [ ] Get repository info
- [ ] Verify all fields

#### Get User
- [ ] Get user by username
- [ ] Verify user data

---

## 📊 Airtable Node Testing

### Prerequisites
- [ ] Airtable account
- [ ] API key generated
- [ ] Test base created
- [ ] Test table with sample data

### Basic Operations

#### Append Record
- [ ] Append record with all fields
- [ ] Use typecast option
- [ ] Verify record in Airtable
- [ ] Check record ID

#### Create Record
- [ ] Create record with required fields
- [ ] Create with optional fields
- [ ] Use typecast
- [ ] Verify in Airtable

#### Delete Record
- [ ] Delete by record ID
- [ ] Verify deletion
- [ ] Test with invalid ID (should error)

#### Get Record
- [ ] Get by record ID
- [ ] Verify all fields returned
- [ ] Test with invalid ID (should error)

#### Update Record
- [ ] Update single field
- [ ] Update multiple fields
- [ ] Verify changes in Airtable

### Advanced Operations

#### List Records
- [ ] List all records
- [ ] Apply filter formula
- [ ] Set max records limit
- [ ] Check pagination offset

#### Search Records
- [ ] Search with filter formula
- [ ] Sort by single field (asc)
- [ ] Sort by single field (desc)
- [ ] Sort by multiple fields
- [ ] Select specific view
- [ ] Select specific fields
- [ ] Combine all options
- [ ] Verify results

### Filter Formula Testing
- [ ] Simple equality: `{Status}="Active"`
- [ ] AND condition: `AND({Status}="Active", {Priority}="High")`
- [ ] OR condition: `OR({Status}="Active", {Status}="Pending")`
- [ ] NOT condition: `NOT({Status}="Archived")`
- [ ] Numeric comparison: `{Score}>80`
- [ ] Date comparison: `IS_AFTER({Date}, TODAY())`

### Sort Testing
```javascript
// Single field
sort: [{ field: 'Name', direction: 'asc' }]

// Multiple fields
sort: [
  { field: 'Priority', direction: 'desc' },
  { field: 'Created', direction: 'asc' }
]
```

---

## 📱 Telegram Node Testing

### Prerequisites
- [ ] Telegram account
- [ ] Bot created via @BotFather
- [ ] Bot token obtained
- [ ] Test chat ID obtained

### Message Operations

#### Send Message
- [ ] Send plain text
- [ ] Send with HTML formatting
- [ ] Send with Markdown
- [ ] Send with MarkdownV2
- [ ] Disable web preview
- [ ] Send silent message
- [ ] Use template variables

#### Send Photo
- [ ] Send photo by URL
- [ ] Add caption
- [ ] Use HTML in caption
- [ ] Send silently

#### Send Document
- [ ] Send document by URL
- [ ] Add caption
- [ ] Verify file received

#### Send Animation
- [ ] Send GIF by URL
- [ ] Add caption
- [ ] Verify animation plays

#### Send Audio
- [ ] Send audio file
- [ ] Add caption
- [ ] Verify audio plays

#### Send Video
- [ ] Send video by URL
- [ ] Add caption
- [ ] Verify video plays

#### Send Sticker
- [ ] Send sticker by file ID
- [ ] Verify sticker displays

#### Send Location
- [ ] Send with coordinates
- [ ] Verify location displays

#### Send Contact
- [ ] Send with phone and name
- [ ] Add last name
- [ ] Verify contact card

#### Send Poll
- [ ] Create regular poll
- [ ] Create quiz poll
- [ ] Set anonymous
- [ ] Allow multiple answers
- [ ] Verify poll appears

### Message Management

#### Edit Message Text
- [ ] Edit sent message
- [ ] Change formatting
- [ ] Verify edit appears

#### Delete Message
- [ ] Delete sent message
- [ ] Verify deletion

#### Pin Message
- [ ] Pin message
- [ ] Pin silently
- [ ] Verify pin

#### Unpin Message
- [ ] Unpin message
- [ ] Verify unpin

### Chat Operations

#### Get Chat
- [ ] Get chat info
- [ ] Verify chat data

#### Get Chat Administrators
- [ ] List admins
- [ ] Verify admin list

#### Get Chat Member
- [ ] Get member by user ID
- [ ] Verify member data

#### Get Chat Member Count
- [ ] Get member count
- [ ] Verify count

#### Leave Chat
- [ ] Bot leaves chat
- [ ] Verify bot left

#### Set Chat Title
- [ ] Change chat title
- [ ] Verify title change

#### Set Chat Description
- [ ] Change description
- [ ] Verify description change

### File Operations

#### Get File
- [ ] Get file by file ID
- [ ] Verify file info
- [ ] Check file path

---

## 💬 WhatsApp Node Testing

### Prerequisites
- [ ] WhatsApp Business account
- [ ] Provider account (Twilio/WhatsApp Business/Green API)
- [ ] API credentials
- [ ] Test phone number

### Provider Testing

#### Twilio
- [ ] Configure Account SID
- [ ] Configure Auth Token
- [ ] Set from number
- [ ] Send test message
- [ ] Verify delivery

#### WhatsApp Business API
- [ ] Configure access token
- [ ] Set phone number ID
- [ ] Send test message
- [ ] Verify delivery

#### Green API
- [ ] Configure instance ID
- [ ] Configure API token
- [ ] Send test message
- [ ] Verify delivery

### Message Types

#### Text Message
- [ ] Send plain text
- [ ] Use template variables
- [ ] Enable URL preview
- [ ] Disable URL preview
- [ ] Verify delivery

#### Template Message
- [ ] Send approved template
- [ ] Add parameters
- [ ] Set language
- [ ] Verify delivery

#### Media Messages

##### Image
- [ ] Send image by URL
- [ ] Add caption
- [ ] Verify image displays

##### Document
- [ ] Send document by URL
- [ ] Add caption
- [ ] Verify document received

##### Audio
- [ ] Send audio by URL
- [ ] Add caption
- [ ] Verify audio plays

##### Video
- [ ] Send video by URL
- [ ] Add caption
- [ ] Verify video plays

#### Location Message
- [ ] Send with coordinates
- [ ] Add location name
- [ ] Add location address
- [ ] Verify location displays

#### Contacts Message
- [ ] Send single contact
- [ ] Send multiple contacts
- [ ] Include phone numbers
- [ ] Include emails
- [ ] Verify contact cards

#### Interactive Messages

##### Button Message
```javascript
{
  type: 'button',
  body: { text: 'Choose:' },
  action: {
    buttons: [
      { type: 'reply', reply: { id: '1', title: 'Yes' }},
      { type: 'reply', reply: { id: '2', title: 'No' }}
    ]
  }
}
```
- [ ] Send button message
- [ ] Verify buttons display
- [ ] Test button clicks

##### List Message
```javascript
{
  type: 'list',
  body: { text: 'Select:' },
  action: {
    button: 'Options',
    sections: [{
      title: 'Section 1',
      rows: [
        { id: '1', title: 'Option 1' }
      ]
    }]
  }
}
```
- [ ] Send list message
- [ ] Verify list displays
- [ ] Test list selection

#### Reaction Message
- [ ] React to message
- [ ] Use different emojis
- [ ] Verify reaction displays

---

## Common Testing Scenarios

### Template Variables
Test in all nodes:
```javascript
// Simple variable
message: 'Hello {{inputs.name}}'

// Nested variable
message: 'Email: {{inputs.user.email}}'

// Multiple variables
message: 'Order {{inputs.orderId}} for {{inputs.customerName}}'
```

### Error Handling
- [ ] Test with invalid credentials
- [ ] Test with missing required fields
- [ ] Test with invalid IDs
- [ ] Test with network timeout
- [ ] Verify error messages
- [ ] Check error port output

### Retry Logic
- [ ] Configure retry settings
- [ ] Simulate temporary failure
- [ ] Verify retry attempts
- [ ] Check final success/failure

### Performance Testing
- [ ] Send 10 operations sequentially
- [ ] Send 10 operations in parallel
- [ ] Measure response times
- [ ] Check memory usage
- [ ] Monitor error rates

---

## Integration Testing

### Workflow Scenarios

#### GitHub → Slack
- [ ] Create issue → Send Slack notification
- [ ] PR merged → Send Slack message
- [ ] Comment added → Send Slack alert

#### Airtable → Email
- [ ] New record → Send email
- [ ] Record updated → Send notification
- [ ] Record deleted → Send alert

#### Telegram → Airtable
- [ ] Receive message → Create record
- [ ] Poll response → Update record
- [ ] Command received → Query records

#### WhatsApp → GitHub
- [ ] Message received → Create issue
- [ ] Button clicked → Update PR
- [ ] Template sent → Add comment

---

## Regression Testing

After any code changes, verify:
- [ ] All existing operations still work
- [ ] No breaking changes in API
- [ ] Error handling still functions
- [ ] Template variables still work
- [ ] Statistics tracking still works
- [ ] All tests pass

---

## Production Readiness Checklist

### Security
- [ ] API keys stored securely
- [ ] No credentials in logs
- [ ] HTTPS for all API calls
- [ ] Input validation implemented
- [ ] Rate limiting respected

### Performance
- [ ] Response times acceptable
- [ ] Memory usage reasonable
- [ ] No memory leaks
- [ ] Proper connection cleanup
- [ ] Efficient data handling

### Reliability
- [ ] Error handling comprehensive
- [ ] Retry logic implemented
- [ ] Timeout handling
- [ ] Graceful degradation
- [ ] Proper logging

### Documentation
- [ ] All operations documented
- [ ] Examples provided
- [ ] Error messages clear
- [ ] Configuration explained
- [ ] Troubleshooting guide available

---

## Sign-off

### GitHub Node
- [ ] All operations tested
- [ ] Integration tests passed
- [ ] Performance acceptable
- [ ] Documentation complete
- **Tested by:** ________________
- **Date:** ________________

### Airtable Node
- [ ] All operations tested
- [ ] Integration tests passed
- [ ] Performance acceptable
- [ ] Documentation complete
- **Tested by:** ________________
- **Date:** ________________

### Telegram Node
- [ ] All operations tested
- [ ] Integration tests passed
- [ ] Performance acceptable
- [ ] Documentation complete
- **Tested by:** ________________
- **Date:** ________________

### WhatsApp Node
- [ ] All operations tested
- [ ] Integration tests passed
- [ ] Performance acceptable
- [ ] Documentation complete
- **Tested by:** ________________
- **Date:** ________________

---

*Testing Checklist Version: 1.0*
*Last Updated: December 2024*
