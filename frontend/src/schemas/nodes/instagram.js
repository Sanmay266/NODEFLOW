/**
 * Instagram Node Schema
 * Full Instagram Graph API integration for business accounts
 */

import { COMMON_FIELDS } from '../common-fields.js';

const instagramSchema = {
  type: 'instagram',
  category: 'social',
  name: 'Instagram',
  description: 'Instagram Graph API: posts, stories, insights, comments, hashtags',
  icon: '📸',
  color: '#E1306C',
  
  hasErrorPort: true,
  credentialType: 'instagram',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    credentialId: {
      type: 'credential',
      label: 'Instagram Business Credential',
      required: true,
      provider: 'instagram',
      scope: 'instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_insights',
      group: 'authentication'
    },
    
    accountId: {
      type: 'string',
      label: 'Instagram Business Account ID',
      placeholder: 'me or numeric ID',
      default: 'me',
      description: 'Instagram Business Account ID (use "me" for authenticated account)',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'media', label: 'Media (Posts/Reels)' },
        { value: 'story', label: 'Story' },
        { value: 'comment', label: 'Comment' },
        { value: 'user', label: 'User/Profile' },
        { value: 'hashtag', label: 'Hashtag' },
        { value: 'insights', label: 'Insights/Analytics' }
      ],
      default: 'media',
      group: 'operation'
    },
    
    // Media Operations
    mediaOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'publish', label: 'Publish Media' },
        { value: 'publishCarousel', label: 'Publish Carousel' },
        { value: 'publishReel', label: 'Publish Reel' },
        { value: 'get', label: 'Get Media' },
        { value: 'getAll', label: 'Get All Media' },
        { value: 'delete', label: 'Delete Media' },
        { value: 'getInsights', label: 'Get Media Insights' }
      ],
      default: 'getAll',
      showIf: { resource: 'media' },
      group: 'operation'
    },
    
    // Story Operations
    storyOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'publish', label: 'Publish Story' },
        { value: 'getAll', label: 'Get Stories' },
        { value: 'getInsights', label: 'Get Story Insights' }
      ],
      default: 'getAll',
      showIf: { resource: 'story' },
      group: 'operation'
    },
    
    // Comment Operations
    commentOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Comment' },
        { value: 'reply', label: 'Reply to Comment' },
        { value: 'getAll', label: 'Get Comments' },
        { value: 'delete', label: 'Delete Comment' },
        { value: 'hide', label: 'Hide Comment' },
        { value: 'unhide', label: 'Unhide Comment' }
      ],
      default: 'getAll',
      showIf: { resource: 'comment' },
      group: 'operation'
    },
    
    // User Operations
    userOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getProfile', label: 'Get Profile' },
        { value: 'getBusinessDiscovery', label: 'Business Discovery (Other Account)' },
        { value: 'getMentions', label: 'Get Mentions' },
        { value: 'getTaggedMedia', label: 'Get Tagged Media' }
      ],
      default: 'getProfile',
      showIf: { resource: 'user' },
      group: 'operation'
    },
    
    // Hashtag Operations
    hashtagOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'search', label: 'Search Hashtag' },
        { value: 'getTopMedia', label: 'Get Top Media' },
        { value: 'getRecentMedia', label: 'Get Recent Media' }
      ],
      default: 'search',
      showIf: { resource: 'hashtag' },
      group: 'operation'
    },
    
    // Insights Operations
    insightsOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getAccountInsights', label: 'Get Account Insights' },
        { value: 'getAudienceInsights', label: 'Get Audience Demographics' },
        { value: 'getOnlineFollowers', label: 'Get Online Followers' }
      ],
      default: 'getAccountInsights',
      showIf: { resource: 'insights' },
      group: 'operation'
    },
    
    // Media Fields
    mediaId: {
      type: 'string',
      label: 'Media ID',
      placeholder: '17895695668004550',
      showIf: { 
        resource: ['media', 'comment'], 
        mediaOperation: ['get', 'delete', 'getInsights'],
        commentOperation: ['create', 'getAll']
      },
      group: 'media'
    },
    
    imageUrl: {
      type: 'string',
      label: 'Image URL',
      placeholder: 'https://example.com/image.jpg',
      description: 'Public URL of the image (must be accessible by Instagram)',
      showIf: { 
        resource: ['media', 'story'], 
        mediaOperation: ['publish', 'publishCarousel'],
        storyOperation: 'publish'
      },
      group: 'media'
    },
    
    videoUrl: {
      type: 'string',
      label: 'Video URL',
      placeholder: 'https://example.com/video.mp4',
      description: 'Public URL of the video (MP4, max 60s for feed, 60s for reels)',
      showIf: { 
        resource: ['media', 'story'], 
        mediaOperation: ['publish', 'publishReel'],
        storyOperation: 'publish'
      },
      group: 'media'
    },
    
    mediaType: {
      type: 'select',
      label: 'Media Type',
      options: [
        { value: 'IMAGE', label: 'Image' },
        { value: 'VIDEO', label: 'Video' },
        { value: 'CAROUSEL', label: 'Carousel' },
        { value: 'REELS', label: 'Reel' }
      ],
      default: 'IMAGE',
      showIf: { resource: 'media', mediaOperation: 'publish' },
      group: 'media'
    },
    
    caption: {
      type: 'textarea',
      label: 'Caption',
      placeholder: 'Your post caption... #hashtag @mention',
      description: 'Post caption (max 2200 characters, 30 hashtags)',
      showIf: { 
        resource: ['media', 'story'], 
        mediaOperation: ['publish', 'publishCarousel', 'publishReel'],
        storyOperation: 'publish'
      },
      group: 'media'
    },
    
    carouselItems: {
      type: 'code',
      label: 'Carousel Items (JSON)',
      language: 'json',
      placeholder: '[{"image_url": "https://..."}, {"video_url": "https://..."}]',
      description: 'Array of media items for carousel (2-10 items)',
      showIf: { resource: 'media', mediaOperation: 'publishCarousel' },
      group: 'media'
    },
    
    coverUrl: {
      type: 'string',
      label: 'Cover Image URL',
      placeholder: 'https://example.com/cover.jpg',
      description: 'Cover image for video/reel',
      showIf: { resource: 'media', mediaOperation: ['publish', 'publishReel'] },
      group: 'media'
    },
    
    thumbOffset: {
      type: 'number',
      label: 'Thumbnail Offset (ms)',
      default: 0,
      description: 'Offset in milliseconds for video thumbnail',
      showIf: { resource: 'media', mediaOperation: ['publish', 'publishReel'] },
      group: 'media'
    },
    
    locationId: {
      type: 'string',
      label: 'Location ID',
      placeholder: 'Facebook Page ID for location',
      description: 'Tag a location (Facebook Page ID)',
      showIf: { resource: 'media', mediaOperation: ['publish', 'publishCarousel', 'publishReel'] },
      group: 'media'
    },
    
    userTags: {
      type: 'code',
      label: 'User Tags (JSON)',
      language: 'json',
      placeholder: '[{"username": "user1", "x": 0.5, "y": 0.5}]',
      description: 'Tag users in the image (x, y are 0-1 coordinates)',
      showIf: { resource: 'media', mediaOperation: ['publish', 'publishCarousel'] },
      group: 'media'
    },
    
    // Comment Fields
    commentId: {
      type: 'string',
      label: 'Comment ID',
      showIf: { resource: 'comment', commentOperation: ['reply', 'delete', 'hide', 'unhide'] },
      group: 'comment'
    },
    
    commentText: {
      type: 'textarea',
      label: 'Comment Text',
      placeholder: 'Your comment...',
      showIf: { resource: 'comment', commentOperation: ['create', 'reply'] },
      group: 'comment'
    },
    
    // User/Discovery Fields
    username: {
      type: 'string',
      label: 'Username',
      placeholder: 'instagram_username',
      description: 'Username to look up (without @)',
      showIf: { resource: 'user', userOperation: 'getBusinessDiscovery' },
      group: 'user'
    },
    
    // Hashtag Fields
    hashtagName: {
      type: 'string',
      label: 'Hashtag',
      placeholder: 'photography',
      description: 'Hashtag to search (without #)',
      showIf: { resource: 'hashtag' },
      group: 'hashtag'
    },
    
    hashtagId: {
      type: 'string',
      label: 'Hashtag ID',
      placeholder: '17841563188083620',
      description: 'Hashtag ID (from search)',
      showIf: { resource: 'hashtag', hashtagOperation: ['getTopMedia', 'getRecentMedia'] },
      group: 'hashtag'
    },
    
    // Insights Fields
    metrics: {
      type: 'multiselect',
      label: 'Metrics',
      options: [
        { value: 'impressions', label: 'Impressions' },
        { value: 'reach', label: 'Reach' },
        { value: 'profile_views', label: 'Profile Views' },
        { value: 'follower_count', label: 'Follower Count' },
        { value: 'email_contacts', label: 'Email Contacts' },
        { value: 'phone_call_clicks', label: 'Phone Call Clicks' },
        { value: 'text_message_clicks', label: 'Text Message Clicks' },
        { value: 'get_directions_clicks', label: 'Get Directions Clicks' },
        { value: 'website_clicks', label: 'Website Clicks' }
      ],
      default: ['impressions', 'reach', 'profile_views'],
      showIf: { resource: 'insights', insightsOperation: 'getAccountInsights' },
      group: 'insights'
    },
    
    mediaMetrics: {
      type: 'multiselect',
      label: 'Media Metrics',
      options: [
        { value: 'engagement', label: 'Engagement' },
        { value: 'impressions', label: 'Impressions' },
        { value: 'reach', label: 'Reach' },
        { value: 'saved', label: 'Saved' },
        { value: 'video_views', label: 'Video Views' },
        { value: 'likes', label: 'Likes' },
        { value: 'comments', label: 'Comments' },
        { value: 'shares', label: 'Shares' }
      ],
      default: ['engagement', 'impressions', 'reach'],
      showIf: { resource: 'media', mediaOperation: 'getInsights' },
      group: 'insights'
    },
    
    period: {
      type: 'select',
      label: 'Period',
      options: [
        { value: 'day', label: 'Day' },
        { value: 'week', label: 'Week' },
        { value: 'days_28', label: '28 Days' },
        { value: 'lifetime', label: 'Lifetime' }
      ],
      default: 'day',
      showIf: { resource: 'insights' },
      group: 'insights'
    },
    
    since: {
      type: 'string',
      label: 'Since Date',
      placeholder: '2024-01-01',
      description: 'Start date (YYYY-MM-DD)',
      showIf: { resource: 'insights', insightsOperation: 'getAccountInsights' },
      group: 'insights'
    },
    
    until: {
      type: 'string',
      label: 'Until Date',
      placeholder: '2024-01-31',
      description: 'End date (YYYY-MM-DD)',
      showIf: { resource: 'insights', insightsOperation: 'getAccountInsights' },
      group: 'insights'
    },
    
    // Pagination
    limit: {
      type: 'number',
      label: 'Limit',
      default: 25,
      min: 1,
      max: 100,
      group: 'pagination'
    },
    
    after: {
      type: 'string',
      label: 'After Cursor',
      placeholder: 'Pagination cursor',
      description: 'Cursor for pagination',
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'media', label: 'Media', defaultOpen: true },
    { id: 'comment', label: 'Comment', defaultOpen: true },
    { id: 'user', label: 'User', defaultOpen: true },
    { id: 'hashtag', label: 'Hashtag', defaultOpen: true },
    { id: 'insights', label: 'Insights', defaultOpen: true },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Publish Image Post',
      config: {
        resource: 'media',
        mediaOperation: 'publish',
        mediaType: 'IMAGE',
        imageUrl: 'https://example.com/photo.jpg',
        caption: 'Check out this amazing photo! #photography #nature'
      }
    },
    {
      name: 'Get Account Insights',
      config: {
        resource: 'insights',
        insightsOperation: 'getAccountInsights',
        metrics: ['impressions', 'reach', 'profile_views'],
        period: 'days_28'
      }
    },
    {
      name: 'Search Hashtag',
      config: {
        resource: 'hashtag',
        hashtagOperation: 'search',
        hashtagName: 'photography'
      }
    }
  ]
};

export default instagramSchema;
