/**
 * YouTube Node Schema
 * Full YouTube Data API v3 integration
 */

import { COMMON_FIELDS } from '../common-fields.js';

const youtubeSchema = {
  type: 'youtube',
  category: 'integrations',
  name: 'YouTube',
  description: 'YouTube: videos, channels, playlists, comments, analytics, live streaming',
  icon: '▶️',
  color: '#FF0000',
  
  hasErrorPort: true,
  credentialType: 'youtube',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    credentialId: {
      type: 'credential',
      label: 'YouTube Credential',
      required: true,
      provider: 'google',
      scope: 'youtube,youtube.readonly,youtube.upload',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'video', label: 'Video' },
        { value: 'channel', label: 'Channel' },
        { value: 'playlist', label: 'Playlist' },
        { value: 'playlistItem', label: 'Playlist Item' },
        { value: 'comment', label: 'Comment' },
        { value: 'subscription', label: 'Subscription' },
        { value: 'search', label: 'Search' },
        { value: 'caption', label: 'Caption' },
        { value: 'analytics', label: 'Analytics' }
      ],
      default: 'video',
      group: 'operation'
    },
    
    // Video Operations
    videoOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Video' },
        { value: 'list', label: 'List Videos' },
        { value: 'upload', label: 'Upload Video' },
        { value: 'update', label: 'Update Video' },
        { value: 'delete', label: 'Delete Video' },
        { value: 'rate', label: 'Rate Video' }
      ],
      default: 'get',
      showIf: { resource: 'video' },
      group: 'operation'
    },
    
    // Channel Operations
    channelOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Channel' },
        { value: 'list', label: 'List Channels' },
        { value: 'update', label: 'Update Channel' }
      ],
      default: 'get',
      showIf: { resource: 'channel' },
      group: 'operation'
    },
    
    // Playlist Operations
    playlistOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Playlist' },
        { value: 'list', label: 'List Playlists' },
        { value: 'create', label: 'Create Playlist' },
        { value: 'update', label: 'Update Playlist' },
        { value: 'delete', label: 'Delete Playlist' }
      ],
      default: 'list',
      showIf: { resource: 'playlist' },
      group: 'operation'
    },
    
    // Playlist Item Operations
    playlistItemOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Items' },
        { value: 'insert', label: 'Add Video' },
        { value: 'update', label: 'Update Position' },
        { value: 'delete', label: 'Remove Video' }
      ],
      default: 'list',
      showIf: { resource: 'playlistItem' },
      group: 'operation'
    },
    
    // Comment Operations
    commentOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'listThreads', label: 'List Comments' },
        { value: 'insert', label: 'Post Comment' },
        { value: 'reply', label: 'Reply' },
        { value: 'update', label: 'Update' },
        { value: 'delete', label: 'Delete' },
        { value: 'setModerationStatus', label: 'Moderate' }
      ],
      default: 'listThreads',
      showIf: { resource: 'comment' },
      group: 'operation'
    },
    
    // Subscription Operations
    subscriptionOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Subscriptions' },
        { value: 'insert', label: 'Subscribe' },
        { value: 'delete', label: 'Unsubscribe' }
      ],
      default: 'list',
      showIf: { resource: 'subscription' },
      group: 'operation'
    },
    
    // Caption Operations
    captionOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Captions' },
        { value: 'download', label: 'Download' },
        { value: 'insert', label: 'Upload' },
        { value: 'delete', label: 'Delete' }
      ],
      default: 'list',
      showIf: { resource: 'caption' },
      group: 'operation'
    },
    
    // Analytics Operations
    analyticsOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getChannelAnalytics', label: 'Channel Analytics' },
        { value: 'getVideoAnalytics', label: 'Video Analytics' },
        { value: 'getDemographics', label: 'Demographics' },
        { value: 'getTrafficSources', label: 'Traffic Sources' }
      ],
      default: 'getChannelAnalytics',
      showIf: { resource: 'analytics' },
      group: 'operation'
    },
    
    // Video Fields
    videoId: {
      type: 'string',
      label: 'Video ID',
      placeholder: 'dQw4w9WgXcQ',
      showIf: { 
        resource: ['video', 'comment', 'caption', 'playlistItem', 'analytics'],
        videoOperation: ['get', 'update', 'delete', 'rate'],
        commentOperation: ['listThreads', 'insert'],
        captionOperation: ['list', 'insert'],
        playlistItemOperation: 'insert',
        analyticsOperation: 'getVideoAnalytics'
      },
      group: 'video'
    },
    
    videoTitle: {
      type: 'string',
      label: 'Title',
      showIf: { resource: 'video', videoOperation: ['upload', 'update'] },
      group: 'video'
    },
    
    videoDescription: {
      type: 'textarea',
      label: 'Description',
      showIf: { resource: 'video', videoOperation: ['upload', 'update'] },
      group: 'video'
    },
    
    videoTags: {
      type: 'string',
      label: 'Tags',
      placeholder: 'tag1,tag2,tag3',
      showIf: { resource: 'video', videoOperation: ['upload', 'update'] },
      group: 'video'
    },
    
    categoryId: {
      type: 'select',
      label: 'Category',
      options: [
        { value: '1', label: 'Film & Animation' },
        { value: '10', label: 'Music' },
        { value: '20', label: 'Gaming' },
        { value: '22', label: 'People & Blogs' },
        { value: '24', label: 'Entertainment' },
        { value: '27', label: 'Education' },
        { value: '28', label: 'Science & Technology' }
      ],
      default: '22',
      showIf: { resource: 'video', videoOperation: ['upload', 'update'] },
      group: 'video'
    },
    
    privacyStatus: {
      type: 'select',
      label: 'Privacy',
      options: [
        { value: 'public', label: 'Public' },
        { value: 'unlisted', label: 'Unlisted' },
        { value: 'private', label: 'Private' }
      ],
      default: 'private',
      showIf: { 
        resource: ['video', 'playlist'],
        videoOperation: ['upload', 'update'],
        playlistOperation: ['create', 'update']
      },
      group: 'video'
    },
    
    rating: {
      type: 'select',
      label: 'Rating',
      options: [
        { value: 'like', label: 'Like' },
        { value: 'dislike', label: 'Dislike' },
        { value: 'none', label: 'Remove' }
      ],
      default: 'like',
      showIf: { resource: 'video', videoOperation: 'rate' },
      group: 'video'
    },
    
    // Channel Fields
    channelId: {
      type: 'string',
      label: 'Channel ID',
      placeholder: 'UC...',
      showIf: { 
        resource: ['channel', 'playlist', 'subscription', 'analytics'],
        channelOperation: ['get', 'update'],
        playlistOperation: 'list',
        subscriptionOperation: ['list', 'insert']
      },
      group: 'channel'
    },
    
    // Playlist Fields
    playlistId: {
      type: 'string',
      label: 'Playlist ID',
      placeholder: 'PL...',
      showIf: { 
        resource: ['playlist', 'playlistItem'],
        playlistOperation: ['get', 'update', 'delete'],
        playlistItemOperation: ['list', 'insert']
      },
      group: 'playlist'
    },
    
    playlistTitle: {
      type: 'string',
      label: 'Title',
      showIf: { resource: 'playlist', playlistOperation: ['create', 'update'] },
      group: 'playlist'
    },
    
    playlistDescription: {
      type: 'textarea',
      label: 'Description',
      showIf: { resource: 'playlist', playlistOperation: ['create', 'update'] },
      group: 'playlist'
    },
    
    // Comment Fields
    commentThreadId: {
      type: 'string',
      label: 'Thread ID',
      showIf: { resource: 'comment', commentOperation: 'reply' },
      group: 'comment'
    },
    
    commentId: {
      type: 'string',
      label: 'Comment ID',
      showIf: { resource: 'comment', commentOperation: ['update', 'delete', 'setModerationStatus'] },
      group: 'comment'
    },
    
    commentText: {
      type: 'textarea',
      label: 'Comment',
      showIf: { resource: 'comment', commentOperation: ['insert', 'reply', 'update'] },
      group: 'comment'
    },
    
    // Search Fields
    query: {
      type: 'string',
      label: 'Search Query',
      placeholder: 'nodejs tutorial',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    searchType: {
      type: 'select',
      label: 'Type',
      options: [
        { value: 'video', label: 'Videos' },
        { value: 'channel', label: 'Channels' },
        { value: 'playlist', label: 'Playlists' }
      ],
      default: 'video',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    order: {
      type: 'select',
      label: 'Sort',
      options: [
        { value: 'relevance', label: 'Relevance' },
        { value: 'date', label: 'Date' },
        { value: 'viewCount', label: 'Views' },
        { value: 'rating', label: 'Rating' }
      ],
      default: 'relevance',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    // Analytics Fields
    startDate: {
      type: 'string',
      label: 'Start Date',
      placeholder: '2024-01-01',
      showIf: { resource: 'analytics' },
      group: 'analytics'
    },
    
    endDate: {
      type: 'string',
      label: 'End Date',
      placeholder: '2024-12-31',
      showIf: { resource: 'analytics' },
      group: 'analytics'
    },
    
    analyticsMetrics: {
      type: 'multiselect',
      label: 'Metrics',
      options: [
        { value: 'views', label: 'Views' },
        { value: 'estimatedMinutesWatched', label: 'Watch Time' },
        { value: 'averageViewDuration', label: 'Avg Duration' },
        { value: 'subscribersGained', label: 'Subs Gained' },
        { value: 'likes', label: 'Likes' },
        { value: 'comments', label: 'Comments' }
      ],
      default: ['views', 'estimatedMinutesWatched'],
      showIf: { resource: 'analytics' },
      group: 'analytics'
    },
    
    // Parts
    parts: {
      type: 'multiselect',
      label: 'Parts',
      options: [
        { value: 'snippet', label: 'Snippet' },
        { value: 'contentDetails', label: 'Content Details' },
        { value: 'statistics', label: 'Statistics' },
        { value: 'status', label: 'Status' }
      ],
      default: ['snippet', 'statistics'],
      group: 'options'
    },
    
    // Pagination
    maxResults: {
      type: 'number',
      label: 'Max Results',
      default: 25,
      min: 1,
      max: 50,
      group: 'pagination'
    },
    
    pageToken: {
      type: 'string',
      label: 'Page Token',
      group: 'pagination'
    },
    
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'video', label: 'Video', defaultOpen: true },
    { id: 'channel', label: 'Channel', defaultOpen: true },
    { id: 'playlist', label: 'Playlist', defaultOpen: true },
    { id: 'comment', label: 'Comment', defaultOpen: true },
    { id: 'search', label: 'Search', defaultOpen: true },
    { id: 'analytics', label: 'Analytics', defaultOpen: true },
    { id: 'options', label: 'Options', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Search Videos',
      config: {
        resource: 'search',
        query: 'nodejs tutorial',
        searchType: 'video',
        order: 'viewCount',
        maxResults: 10
      }
    },
    {
      name: 'Get Video Analytics',
      config: {
        resource: 'analytics',
        analyticsOperation: 'getVideoAnalytics',
        videoId: 'dQw4w9WgXcQ',
        startDate: '2024-01-01',
        endDate: '2024-12-31'
      }
    }
  ]
};

export default youtubeSchema;
