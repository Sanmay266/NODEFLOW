/**
 * X (Twitter) Node Schema
 * Full Twitter API v2 integration
 */

import { COMMON_FIELDS } from '../common-fields.js';

const xSchema = {
  type: 'x',
  category: 'social',
  name: 'X (Twitter)',
  description: 'X/Twitter: tweets, users, lists, DMs, followers, spaces, analytics',
  icon: '𝕏',
  color: '#000000',
  
  hasErrorPort: true,
  credentialType: 'x',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    credentialId: {
      type: 'credential',
      label: 'X/Twitter Credential',
      required: true,
      provider: 'twitter',
      scope: 'tweet.read,tweet.write,users.read,dm.read,dm.write,follows.read,follows.write,list.read,list.write',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'tweet', label: 'Tweet' },
        { value: 'user', label: 'User' },
        { value: 'dm', label: 'Direct Message' },
        { value: 'list', label: 'List' },
        { value: 'follower', label: 'Followers/Following' },
        { value: 'like', label: 'Like' },
        { value: 'retweet', label: 'Retweet' },
        { value: 'bookmark', label: 'Bookmark' },
        { value: 'space', label: 'Space' },
        { value: 'search', label: 'Search' }
      ],
      default: 'tweet',
      group: 'operation'
    },
    
    // Tweet Operations
    tweetOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Tweet' },
        { value: 'createThread', label: 'Create Thread' },
        { value: 'get', label: 'Get Tweet' },
        { value: 'getMultiple', label: 'Get Multiple Tweets' },
        { value: 'delete', label: 'Delete Tweet' },
        { value: 'reply', label: 'Reply to Tweet' },
        { value: 'quote', label: 'Quote Tweet' },
        { value: 'getReplies', label: 'Get Replies' },
        { value: 'getQuotes', label: 'Get Quote Tweets' },
        { value: 'hide', label: 'Hide Reply' },
        { value: 'unhide', label: 'Unhide Reply' }
      ],
      default: 'create',
      showIf: { resource: 'tweet' },
      group: 'operation'
    },
    
    // User Operations
    userOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get User by ID' },
        { value: 'getByUsername', label: 'Get User by Username' },
        { value: 'getMultiple', label: 'Get Multiple Users' },
        { value: 'getMe', label: 'Get Authenticated User' },
        { value: 'getTweets', label: 'Get User Tweets' },
        { value: 'getMentions', label: 'Get User Mentions' },
        { value: 'getTimeline', label: 'Get Home Timeline' },
        { value: 'block', label: 'Block User' },
        { value: 'unblock', label: 'Unblock User' },
        { value: 'mute', label: 'Mute User' },
        { value: 'unmute', label: 'Unmute User' }
      ],
      default: 'getByUsername',
      showIf: { resource: 'user' },
      group: 'operation'
    },
    
    // DM Operations
    dmOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'send', label: 'Send Direct Message' },
        { value: 'getConversations', label: 'Get Conversations' },
        { value: 'getMessages', label: 'Get Messages' },
        { value: 'createConversation', label: 'Create Conversation' }
      ],
      default: 'send',
      showIf: { resource: 'dm' },
      group: 'operation'
    },
    
    // List Operations
    listOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create List' },
        { value: 'get', label: 'Get List' },
        { value: 'update', label: 'Update List' },
        { value: 'delete', label: 'Delete List' },
        { value: 'getOwned', label: 'Get Owned Lists' },
        { value: 'getMemberships', label: 'Get List Memberships' },
        { value: 'getTweets', label: 'Get List Tweets' },
        { value: 'getMembers', label: 'Get List Members' },
        { value: 'addMember', label: 'Add Member' },
        { value: 'removeMember', label: 'Remove Member' },
        { value: 'follow', label: 'Follow List' },
        { value: 'unfollow', label: 'Unfollow List' },
        { value: 'pin', label: 'Pin List' },
        { value: 'unpin', label: 'Unpin List' }
      ],
      default: 'getOwned',
      showIf: { resource: 'list' },
      group: 'operation'
    },
    
    // Follower Operations
    followerOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getFollowers', label: 'Get Followers' },
        { value: 'getFollowing', label: 'Get Following' },
        { value: 'follow', label: 'Follow User' },
        { value: 'unfollow', label: 'Unfollow User' },
        { value: 'getPendingFollowers', label: 'Get Pending Followers' }
      ],
      default: 'getFollowers',
      showIf: { resource: 'follower' },
      group: 'operation'
    },
    
    // Like Operations
    likeOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'like', label: 'Like Tweet' },
        { value: 'unlike', label: 'Unlike Tweet' },
        { value: 'getLikedTweets', label: 'Get Liked Tweets' },
        { value: 'getLikingUsers', label: 'Get Users Who Liked' }
      ],
      default: 'like',
      showIf: { resource: 'like' },
      group: 'operation'
    },
    
    // Retweet Operations
    retweetOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'retweet', label: 'Retweet' },
        { value: 'undoRetweet', label: 'Undo Retweet' },
        { value: 'getRetweeters', label: 'Get Retweeters' }
      ],
      default: 'retweet',
      showIf: { resource: 'retweet' },
      group: 'operation'
    },
    
    // Bookmark Operations
    bookmarkOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'add', label: 'Add Bookmark' },
        { value: 'remove', label: 'Remove Bookmark' },
        { value: 'getAll', label: 'Get All Bookmarks' }
      ],
      default: 'getAll',
      showIf: { resource: 'bookmark' },
      group: 'operation'
    },
    
    // Space Operations
    spaceOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Space' },
        { value: 'getByCreator', label: 'Get Spaces by Creator' },
        { value: 'search', label: 'Search Spaces' },
        { value: 'getBuyers', label: 'Get Ticket Buyers' }
      ],
      default: 'search',
      showIf: { resource: 'space' },
      group: 'operation'
    },
    
    // Search Operations
    searchOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'searchRecent', label: 'Search Recent Tweets' },
        { value: 'searchAll', label: 'Search All Tweets (Academic)' },
        { value: 'countRecent', label: 'Count Recent Tweets' },
        { value: 'countAll', label: 'Count All Tweets (Academic)' }
      ],
      default: 'searchRecent',
      showIf: { resource: 'search' },
      group: 'operation'
    },
    
    // Tweet Fields
    tweetId: {
      type: 'string',
      label: 'Tweet ID',
      showIf: { 
        resource: ['tweet', 'like', 'retweet', 'bookmark'],
        tweetOperation: ['get', 'delete', 'reply', 'quote', 'getReplies', 'getQuotes', 'hide', 'unhide'],
        likeOperation: ['like', 'unlike', 'getLikingUsers'],
        retweetOperation: ['retweet', 'undoRetweet', 'getRetweeters'],
        bookmarkOperation: ['add', 'remove']
      },
      group: 'tweet'
    },
    
    tweetIds: {
      type: 'string',
      label: 'Tweet IDs',
      placeholder: 'id1,id2,id3',
      description: 'Comma-separated tweet IDs (max 100)',
      showIf: { resource: 'tweet', tweetOperation: 'getMultiple' },
      group: 'tweet'
    },
    
    tweetText: {
      type: 'textarea',
      label: 'Tweet Text',
      placeholder: 'Just launched our new feature! 🚀 Check it out at {{$json.url}}',
      description: 'Tweet content. Max 280 characters (or 25,000 for X Premium). Supports expressions like {{$json.field}} for dynamic content.',
      showIf: { resource: 'tweet', tweetOperation: ['create', 'reply', 'quote'] },
      group: 'tweet'
    },
    
    threadTweets: {
      type: 'code',
      label: 'Thread Tweets (JSON)',
      language: 'json',
      placeholder: '["First tweet", "Second tweet", "Third tweet"]',
      description: 'Array of tweet texts for thread',
      showIf: { resource: 'tweet', tweetOperation: 'createThread' },
      group: 'tweet'
    },
    
    mediaIds: {
      type: 'string',
      label: 'Media IDs',
      placeholder: 'media_id1,media_id2',
      description: 'Comma-separated media IDs (max 4 images or 1 video)',
      showIf: { resource: 'tweet', tweetOperation: ['create', 'reply', 'quote'] },
      group: 'tweet'
    },
    
    pollOptions: {
      type: 'string',
      label: 'Poll Options',
      placeholder: 'Option 1,Option 2,Option 3',
      description: 'Comma-separated poll options (2-4 options)',
      showIf: { resource: 'tweet', tweetOperation: 'create' },
      group: 'tweet'
    },
    
    pollDuration: {
      type: 'number',
      label: 'Poll Duration (minutes)',
      default: 1440,
      min: 5,
      max: 10080,
      description: '5 minutes to 7 days',
      showIf: { resource: 'tweet', tweetOperation: 'create' },
      group: 'tweet'
    },
    
    replySettings: {
      type: 'select',
      label: 'Reply Settings',
      options: [
        { value: 'everyone', label: 'Everyone' },
        { value: 'mentionedUsers', label: 'Mentioned Users Only' },
        { value: 'following', label: 'Following Only' }
      ],
      default: 'everyone',
      showIf: { resource: 'tweet', tweetOperation: 'create' },
      group: 'tweet'
    },
    
    // User Fields
    userId: {
      type: 'string',
      label: 'User ID',
      showIf: { 
        resource: ['user', 'follower', 'like', 'list', 'dm'],
        userOperation: ['get', 'getTweets', 'getMentions', 'block', 'unblock', 'mute', 'unmute'],
        followerOperation: ['getFollowers', 'getFollowing', 'follow', 'unfollow'],
        likeOperation: 'getLikedTweets',
        listOperation: ['getOwned', 'getMemberships'],
        dmOperation: 'send'
      },
      group: 'user'
    },
    
    userIds: {
      type: 'string',
      label: 'User IDs',
      placeholder: 'id1,id2,id3',
      description: 'Comma-separated user IDs (max 100)',
      showIf: { resource: 'user', userOperation: 'getMultiple' },
      group: 'user'
    },
    
    username: {
      type: 'string',
      label: 'Username',
      placeholder: 'elonmusk',
      description: 'Username without @',
      showIf: { resource: 'user', userOperation: 'getByUsername' },
      group: 'user'
    },
    
    // DM Fields
    conversationId: {
      type: 'string',
      label: 'Conversation ID',
      showIf: { resource: 'dm', dmOperation: 'getMessages' },
      group: 'dm'
    },
    
    dmText: {
      type: 'textarea',
      label: 'Message Text',
      placeholder: 'Your message...',
      showIf: { resource: 'dm', dmOperation: ['send', 'createConversation'] },
      group: 'dm'
    },
    
    participantIds: {
      type: 'string',
      label: 'Participant IDs',
      placeholder: 'user_id1,user_id2',
      description: 'User IDs for group conversation',
      showIf: { resource: 'dm', dmOperation: 'createConversation' },
      group: 'dm'
    },
    
    // List Fields
    listId: {
      type: 'string',
      label: 'List ID',
      showIf: { 
        resource: 'list',
        listOperation: ['get', 'update', 'delete', 'getTweets', 'getMembers', 'addMember', 'removeMember', 'follow', 'unfollow', 'pin', 'unpin']
      },
      group: 'list'
    },
    
    listName: {
      type: 'string',
      label: 'List Name',
      placeholder: 'My List',
      showIf: { resource: 'list', listOperation: ['create', 'update'] },
      group: 'list'
    },
    
    listDescription: {
      type: 'textarea',
      label: 'List Description',
      showIf: { resource: 'list', listOperation: ['create', 'update'] },
      group: 'list'
    },
    
    listPrivate: {
      type: 'toggle',
      label: 'Private List',
      default: false,
      showIf: { resource: 'list', listOperation: ['create', 'update'] },
      group: 'list'
    },
    
    memberUserId: {
      type: 'string',
      label: 'Member User ID',
      showIf: { resource: 'list', listOperation: ['addMember', 'removeMember'] },
      group: 'list'
    },
    
    // Space Fields
    spaceId: {
      type: 'string',
      label: 'Space ID',
      showIf: { resource: 'space', spaceOperation: ['get', 'getBuyers'] },
      group: 'space'
    },
    
    spaceCreatorIds: {
      type: 'string',
      label: 'Creator User IDs',
      placeholder: 'user_id1,user_id2',
      showIf: { resource: 'space', spaceOperation: 'getByCreator' },
      group: 'space'
    },
    
    // Search Fields
    query: {
      type: 'string',
      label: 'Search Query',
      placeholder: '#nodejs OR from:nodejs -is:retweet',
      description: 'Twitter search query (supports operators)',
      showIf: { resource: ['search', 'space'] },
      group: 'search'
    },
    
    startTime: {
      type: 'string',
      label: 'Start Time',
      placeholder: '2024-01-01T00:00:00Z',
      description: 'ISO 8601 timestamp',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    endTime: {
      type: 'string',
      label: 'End Time',
      placeholder: '2024-12-31T23:59:59Z',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    sinceId: {
      type: 'string',
      label: 'Since ID',
      description: 'Return results after this tweet ID',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    untilId: {
      type: 'string',
      label: 'Until ID',
      description: 'Return results before this tweet ID',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    sortOrder: {
      type: 'select',
      label: 'Sort Order',
      options: [
        { value: 'recency', label: 'Most Recent' },
        { value: 'relevancy', label: 'Most Relevant' }
      ],
      default: 'recency',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    // Expansions & Fields
    tweetFields: {
      type: 'multiselect',
      label: 'Tweet Fields',
      options: [
        { value: 'attachments', label: 'Attachments' },
        { value: 'author_id', label: 'Author ID' },
        { value: 'context_annotations', label: 'Context Annotations' },
        { value: 'conversation_id', label: 'Conversation ID' },
        { value: 'created_at', label: 'Created At' },
        { value: 'entities', label: 'Entities' },
        { value: 'geo', label: 'Geo' },
        { value: 'in_reply_to_user_id', label: 'In Reply To' },
        { value: 'lang', label: 'Language' },
        { value: 'public_metrics', label: 'Public Metrics' },
        { value: 'referenced_tweets', label: 'Referenced Tweets' },
        { value: 'source', label: 'Source' }
      ],
      default: ['created_at', 'public_metrics', 'author_id'],
      group: 'fields'
    },
    
    userFields: {
      type: 'multiselect',
      label: 'User Fields',
      options: [
        { value: 'created_at', label: 'Created At' },
        { value: 'description', label: 'Description' },
        { value: 'entities', label: 'Entities' },
        { value: 'location', label: 'Location' },
        { value: 'pinned_tweet_id', label: 'Pinned Tweet' },
        { value: 'profile_image_url', label: 'Profile Image' },
        { value: 'protected', label: 'Protected' },
        { value: 'public_metrics', label: 'Public Metrics' },
        { value: 'url', label: 'URL' },
        { value: 'verified', label: 'Verified' }
      ],
      default: ['description', 'public_metrics', 'profile_image_url'],
      group: 'fields'
    },
    
    // Pagination
    maxResults: {
      type: 'number',
      label: 'Max Results',
      default: 10,
      min: 1,
      max: 100,
      group: 'pagination'
    },
    
    paginationToken: {
      type: 'string',
      label: 'Pagination Token',
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'tweet', label: 'Tweet', defaultOpen: true },
    { id: 'user', label: 'User', defaultOpen: true },
    { id: 'dm', label: 'Direct Message', defaultOpen: true },
    { id: 'list', label: 'List', defaultOpen: true },
    { id: 'space', label: 'Space', defaultOpen: true },
    { id: 'search', label: 'Search', defaultOpen: true },
    { id: 'fields', label: 'Fields', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Post Tweet',
      config: {
        resource: 'tweet',
        tweetOperation: 'create',
        tweetText: 'Hello from NodeFlow! 🚀'
      }
    },
    {
      name: 'Search Tweets',
      config: {
        resource: 'search',
        searchOperation: 'searchRecent',
        query: '#automation -is:retweet',
        maxResults: 50
      }
    },
    {
      name: 'Get User by Username',
      config: {
        resource: 'user',
        userOperation: 'getByUsername',
        username: 'nodejs',
        userFields: ['description', 'public_metrics', 'created_at']
      }
    }
  ]
};

export default xSchema;
