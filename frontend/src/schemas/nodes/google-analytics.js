/**
 * Google Analytics Node Schema
 * Full Google Analytics 4 Data API integration
 */

import { COMMON_FIELDS } from '../common-fields.js';

const googleAnalyticsSchema = {
  type: 'google-analytics',
  category: 'integrations',
  name: 'Google Analytics',
  description: 'Google Analytics 4: reports, realtime, audiences, conversions',
  icon: '📊',
  color: '#F9AB00',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    credentialId: {
      type: 'credential',
      label: 'Google Credential',
      required: true,
      provider: 'google',
      scope: 'analytics,analytics.readonly',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'report', label: 'Report' },
        { value: 'realtime', label: 'Realtime' },
        { value: 'account', label: 'Account' },
        { value: 'property', label: 'Property' },
        { value: 'audience', label: 'Audience' },
        { value: 'conversion', label: 'Conversion Event' },
        { value: 'customDimension', label: 'Custom Dimension' },
        { value: 'customMetric', label: 'Custom Metric' }
      ],
      default: 'report',
      group: 'operation'
    },
    
    // Report Operations
    reportOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'runReport', label: 'Run Report' },
        { value: 'batchRunReports', label: 'Batch Run Reports' },
        { value: 'runPivotReport', label: 'Run Pivot Report' },
        { value: 'runFunnelReport', label: 'Run Funnel Report' },
        { value: 'getMetadata', label: 'Get Metadata' }
      ],
      default: 'runReport',
      showIf: { resource: 'report' },
      group: 'operation'
    },
    
    // Realtime Operations
    realtimeOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'runRealtimeReport', label: 'Run Realtime Report' }
      ],
      default: 'runRealtimeReport',
      showIf: { resource: 'realtime' },
      group: 'operation'
    },
    
    // Account Operations
    accountOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Accounts' },
        { value: 'get', label: 'Get Account' }
      ],
      default: 'list',
      showIf: { resource: 'account' },
      group: 'operation'
    },
    
    // Property Operations
    propertyOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Properties' },
        { value: 'get', label: 'Get Property' },
        { value: 'create', label: 'Create Property' },
        { value: 'update', label: 'Update Property' },
        { value: 'delete', label: 'Delete Property' }
      ],
      default: 'list',
      showIf: { resource: 'property' },
      group: 'operation'
    },
    
    // Audience Operations
    audienceOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Audiences' },
        { value: 'get', label: 'Get Audience' },
        { value: 'create', label: 'Create Audience' },
        { value: 'update', label: 'Update Audience' },
        { value: 'archive', label: 'Archive Audience' }
      ],
      default: 'list',
      showIf: { resource: 'audience' },
      group: 'operation'
    },
    
    // Conversion Operations
    conversionOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Conversion Events' },
        { value: 'get', label: 'Get Conversion Event' },
        { value: 'create', label: 'Create Conversion Event' },
        { value: 'update', label: 'Update Conversion Event' },
        { value: 'delete', label: 'Delete Conversion Event' }
      ],
      default: 'list',
      showIf: { resource: 'conversion' },
      group: 'operation'
    },
    
    // Custom Dimension Operations
    customDimensionOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Custom Dimensions' },
        { value: 'get', label: 'Get Custom Dimension' },
        { value: 'create', label: 'Create Custom Dimension' },
        { value: 'update', label: 'Update Custom Dimension' },
        { value: 'archive', label: 'Archive Custom Dimension' }
      ],
      default: 'list',
      showIf: { resource: 'customDimension' },
      group: 'operation'
    },
    
    // Custom Metric Operations
    customMetricOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Custom Metrics' },
        { value: 'get', label: 'Get Custom Metric' },
        { value: 'create', label: 'Create Custom Metric' },
        { value: 'update', label: 'Update Custom Metric' },
        { value: 'archive', label: 'Archive Custom Metric' }
      ],
      default: 'list',
      showIf: { resource: 'customMetric' },
      group: 'operation'
    },
    
    // Property ID
    propertyId: {
      type: 'string',
      label: 'Property ID',
      placeholder: '123456789',
      description: 'GA4 Property ID (numeric)',
      showIf: { resource: ['report', 'realtime', 'audience', 'conversion', 'customDimension', 'customMetric'] },
      group: 'property'
    },
    
    accountId: {
      type: 'string',
      label: 'Account ID',
      placeholder: '123456789',
      showIf: { resource: ['account', 'property'], accountOperation: 'get', propertyOperation: ['list', 'create'] },
      group: 'property'
    },
    
    // Date Range
    startDate: {
      type: 'string',
      label: 'Start Date',
      default: '7daysAgo',
      placeholder: '7daysAgo, yesterday, or YYYY-MM-DD',
      showIf: { resource: 'report' },
      group: 'dateRange'
    },
    
    endDate: {
      type: 'string',
      label: 'End Date',
      default: 'today',
      placeholder: 'today, yesterday, or YYYY-MM-DD',
      showIf: { resource: 'report' },
      group: 'dateRange'
    },
    
    compareDateRanges: {
      type: 'toggle',
      label: 'Compare Date Ranges',
      default: false,
      showIf: { resource: 'report' },
      group: 'dateRange'
    },
    
    compareStartDate: {
      type: 'string',
      label: 'Compare Start Date',
      placeholder: '14daysAgo',
      showIf: { resource: 'report', compareDateRanges: true },
      group: 'dateRange'
    },
    
    compareEndDate: {
      type: 'string',
      label: 'Compare End Date',
      placeholder: '8daysAgo',
      showIf: { resource: 'report', compareDateRanges: true },
      group: 'dateRange'
    },
    
    // Metrics
    metrics: {
      type: 'multiselect',
      label: 'Metrics',
      options: [
        { value: 'activeUsers', label: 'Active Users' },
        { value: 'newUsers', label: 'New Users' },
        { value: 'totalUsers', label: 'Total Users' },
        { value: 'sessions', label: 'Sessions' },
        { value: 'sessionsPerUser', label: 'Sessions per User' },
        { value: 'averageSessionDuration', label: 'Avg Session Duration' },
        { value: 'screenPageViews', label: 'Page Views' },
        { value: 'screenPageViewsPerSession', label: 'Pages per Session' },
        { value: 'bounceRate', label: 'Bounce Rate' },
        { value: 'engagementRate', label: 'Engagement Rate' },
        { value: 'engagedSessions', label: 'Engaged Sessions' },
        { value: 'eventCount', label: 'Event Count' },
        { value: 'conversions', label: 'Conversions' },
        { value: 'totalRevenue', label: 'Total Revenue' },
        { value: 'purchaseRevenue', label: 'Purchase Revenue' },
        { value: 'transactions', label: 'Transactions' },
        { value: 'ecommercePurchases', label: 'Ecommerce Purchases' },
        { value: 'itemsViewed', label: 'Items Viewed' },
        { value: 'itemsAddedToCart', label: 'Items Added to Cart' },
        { value: 'itemsPurchased', label: 'Items Purchased' }
      ],
      default: ['activeUsers', 'sessions'],
      showIf: { resource: ['report', 'realtime'] },
      group: 'metrics'
    },
    
    customMetrics: {
      type: 'string',
      label: 'Custom Metrics',
      placeholder: 'customEvent:my_metric',
      description: 'Comma-separated custom metric names',
      showIf: { resource: ['report', 'realtime'] },
      group: 'metrics'
    },
    
    // Dimensions
    dimensions: {
      type: 'multiselect',
      label: 'Dimensions',
      options: [
        { value: 'date', label: 'Date' },
        { value: 'dateHour', label: 'Date + Hour' },
        { value: 'dateHourMinute', label: 'Date + Hour + Minute' },
        { value: 'dayOfWeek', label: 'Day of Week' },
        { value: 'month', label: 'Month' },
        { value: 'year', label: 'Year' },
        { value: 'country', label: 'Country' },
        { value: 'city', label: 'City' },
        { value: 'region', label: 'Region' },
        { value: 'continent', label: 'Continent' },
        { value: 'language', label: 'Language' },
        { value: 'browser', label: 'Browser' },
        { value: 'operatingSystem', label: 'Operating System' },
        { value: 'deviceCategory', label: 'Device Category' },
        { value: 'platform', label: 'Platform' },
        { value: 'sessionSource', label: 'Session Source' },
        { value: 'sessionMedium', label: 'Session Medium' },
        { value: 'sessionCampaignName', label: 'Campaign Name' },
        { value: 'sessionDefaultChannelGroup', label: 'Default Channel Group' },
        { value: 'pagePath', label: 'Page Path' },
        { value: 'pageTitle', label: 'Page Title' },
        { value: 'landingPage', label: 'Landing Page' },
        { value: 'eventName', label: 'Event Name' },
        { value: 'isConversionEvent', label: 'Is Conversion Event' },
        { value: 'firstUserSource', label: 'First User Source' },
        { value: 'firstUserMedium', label: 'First User Medium' }
      ],
      default: ['date'],
      showIf: { resource: ['report', 'realtime'] },
      group: 'dimensions'
    },
    
    customDimensions: {
      type: 'string',
      label: 'Custom Dimensions',
      placeholder: 'customEvent:my_dimension',
      description: 'Comma-separated custom dimension names',
      showIf: { resource: ['report', 'realtime'] },
      group: 'dimensions'
    },
    
    // Filters
    dimensionFilter: {
      type: 'code',
      label: 'Dimension Filter (JSON)',
      language: 'json',
      placeholder: '{"filter": {"fieldName": "country", "stringFilter": {"value": "United States"}}}',
      description: 'Filter expression for dimensions',
      showIf: { resource: ['report', 'realtime'] },
      group: 'filters'
    },
    
    metricFilter: {
      type: 'code',
      label: 'Metric Filter (JSON)',
      language: 'json',
      placeholder: '{"filter": {"fieldName": "activeUsers", "numericFilter": {"operation": "GREATER_THAN", "value": {"int64Value": "100"}}}}',
      description: 'Filter expression for metrics',
      showIf: { resource: 'report' },
      group: 'filters'
    },
    
    // Ordering
    orderBy: {
      type: 'code',
      label: 'Order By (JSON)',
      language: 'json',
      placeholder: '[{"metric": {"metricName": "activeUsers"}, "desc": true}]',
      description: 'Array of order by specifications',
      showIf: { resource: 'report' },
      group: 'options'
    },
    
    // Pagination
    limit: {
      type: 'number',
      label: 'Limit',
      default: 100,
      min: 1,
      max: 100000,
      showIf: { resource: ['report', 'realtime'] },
      group: 'pagination'
    },
    
    offset: {
      type: 'number',
      label: 'Offset',
      default: 0,
      min: 0,
      showIf: { resource: 'report' },
      group: 'pagination'
    },
    
    // Audience Fields
    audienceId: {
      type: 'string',
      label: 'Audience ID',
      showIf: { resource: 'audience', audienceOperation: ['get', 'update', 'archive'] },
      group: 'audience'
    },
    
    audienceDisplayName: {
      type: 'string',
      label: 'Display Name',
      placeholder: 'High Value Customers',
      showIf: { resource: 'audience', audienceOperation: ['create', 'update'] },
      group: 'audience'
    },
    
    audienceDescription: {
      type: 'textarea',
      label: 'Description',
      showIf: { resource: 'audience', audienceOperation: ['create', 'update'] },
      group: 'audience'
    },
    
    membershipDurationDays: {
      type: 'number',
      label: 'Membership Duration (days)',
      default: 30,
      min: 1,
      max: 540,
      showIf: { resource: 'audience', audienceOperation: ['create', 'update'] },
      group: 'audience'
    },
    
    audienceFilterClauses: {
      type: 'code',
      label: 'Filter Clauses (JSON)',
      language: 'json',
      placeholder: '[{"clauseType": "INCLUDE", "simpleFilter": {...}}]',
      showIf: { resource: 'audience', audienceOperation: ['create', 'update'] },
      group: 'audience'
    },
    
    // Conversion Fields
    conversionEventId: {
      type: 'string',
      label: 'Conversion Event ID',
      showIf: { resource: 'conversion', conversionOperation: ['get', 'update', 'delete'] },
      group: 'conversion'
    },
    
    conversionEventName: {
      type: 'string',
      label: 'Event Name',
      placeholder: 'purchase',
      showIf: { resource: 'conversion', conversionOperation: ['create', 'update'] },
      group: 'conversion'
    },
    
    countingMethod: {
      type: 'select',
      label: 'Counting Method',
      options: [
        { value: 'ONCE_PER_EVENT', label: 'Once per Event' },
        { value: 'ONCE_PER_SESSION', label: 'Once per Session' }
      ],
      default: 'ONCE_PER_EVENT',
      showIf: { resource: 'conversion', conversionOperation: ['create', 'update'] },
      group: 'conversion'
    },
    
    // Custom Dimension Fields
    customDimensionId: {
      type: 'string',
      label: 'Custom Dimension ID',
      showIf: { resource: 'customDimension', customDimensionOperation: ['get', 'update', 'archive'] },
      group: 'customDimension'
    },
    
    parameterName: {
      type: 'string',
      label: 'Parameter Name',
      placeholder: 'user_type',
      showIf: { resource: ['customDimension', 'customMetric'], customDimensionOperation: ['create', 'update'], customMetricOperation: ['create', 'update'] },
      group: 'customDimension'
    },
    
    displayName: {
      type: 'string',
      label: 'Display Name',
      placeholder: 'User Type',
      showIf: { resource: ['customDimension', 'customMetric'], customDimensionOperation: ['create', 'update'], customMetricOperation: ['create', 'update'] },
      group: 'customDimension'
    },
    
    dimensionScope: {
      type: 'select',
      label: 'Scope',
      options: [
        { value: 'EVENT', label: 'Event' },
        { value: 'USER', label: 'User' },
        { value: 'ITEM', label: 'Item' }
      ],
      default: 'EVENT',
      showIf: { resource: 'customDimension', customDimensionOperation: ['create', 'update'] },
      group: 'customDimension'
    },
    
    // Custom Metric Fields
    customMetricId: {
      type: 'string',
      label: 'Custom Metric ID',
      showIf: { resource: 'customMetric', customMetricOperation: ['get', 'update', 'archive'] },
      group: 'customMetric'
    },
    
    measurementUnit: {
      type: 'select',
      label: 'Measurement Unit',
      options: [
        { value: 'STANDARD', label: 'Standard' },
        { value: 'CURRENCY', label: 'Currency' },
        { value: 'FEET', label: 'Feet' },
        { value: 'METERS', label: 'Meters' },
        { value: 'KILOMETERS', label: 'Kilometers' },
        { value: 'MILES', label: 'Miles' },
        { value: 'MILLISECONDS', label: 'Milliseconds' },
        { value: 'SECONDS', label: 'Seconds' },
        { value: 'MINUTES', label: 'Minutes' },
        { value: 'HOURS', label: 'Hours' }
      ],
      default: 'STANDARD',
      showIf: { resource: 'customMetric', customMetricOperation: ['create', 'update'] },
      group: 'customMetric'
    },
    
    metricScope: {
      type: 'select',
      label: 'Scope',
      options: [
        { value: 'EVENT', label: 'Event' }
      ],
      default: 'EVENT',
      showIf: { resource: 'customMetric', customMetricOperation: ['create', 'update'] },
      group: 'customMetric'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'property', label: 'Property', defaultOpen: true },
    { id: 'dateRange', label: 'Date Range', defaultOpen: true },
    { id: 'metrics', label: 'Metrics', defaultOpen: true },
    { id: 'dimensions', label: 'Dimensions', defaultOpen: true },
    { id: 'filters', label: 'Filters', defaultOpen: false },
    { id: 'options', label: 'Options', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false },
    { id: 'audience', label: 'Audience', defaultOpen: true },
    { id: 'conversion', label: 'Conversion', defaultOpen: true },
    { id: 'customDimension', label: 'Custom Dimension', defaultOpen: true },
    { id: 'customMetric', label: 'Custom Metric', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Basic Traffic Report',
      config: {
        resource: 'report',
        reportOperation: 'runReport',
        propertyId: '123456789',
        startDate: '7daysAgo',
        endDate: 'today',
        metrics: ['activeUsers', 'sessions', 'screenPageViews'],
        dimensions: ['date']
      }
    },
    {
      name: 'Traffic by Source',
      config: {
        resource: 'report',
        reportOperation: 'runReport',
        propertyId: '123456789',
        startDate: '30daysAgo',
        endDate: 'today',
        metrics: ['activeUsers', 'sessions', 'conversions'],
        dimensions: ['sessionSource', 'sessionMedium']
      }
    },
    {
      name: 'Realtime Active Users',
      config: {
        resource: 'realtime',
        realtimeOperation: 'runRealtimeReport',
        propertyId: '123456789',
        metrics: ['activeUsers'],
        dimensions: ['country', 'deviceCategory']
      }
    }
  ]
};

export default googleAnalyticsSchema;
