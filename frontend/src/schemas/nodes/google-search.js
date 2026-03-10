/**
 * Google Search Node Schema
 * Web search using Google Custom Search API
 */

import { COMMON_FIELDS } from '../common-fields.js';

const googleSearchSchema = {
  type: 'google-search',
  category: 'integrations',
  name: 'Google Search',
  description: 'Search the web using Google Custom Search API',
  icon: '🔍',
  color: '#4285F4',
  hasErrorPort: true,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    apiKey: {
      type: 'password',
      label: 'API Key',
      placeholder: 'Your Google API key',
      description: 'Google Cloud API key with Custom Search API enabled',
      required: true,
      group: 'authentication'
    },
    
    searchEngineId: {
      type: 'string',
      label: 'Search Engine ID',
      placeholder: 'cx=...',
      description: 'Custom Search Engine ID (from programmablesearchengine.google.com)',
      required: true,
      group: 'authentication'
    },
    
    // Search Parameters
    query: {
      type: 'string',
      label: 'Search Query',
      placeholder: 'Enter search terms...',
      description: 'The search query. Supports expressions like {{$json.searchTerm}}',
      required: true,
      group: 'search'
    },
    
    searchType: {
      type: 'select',
      label: 'Search Type',
      options: [
        { value: 'web', label: 'Web Search' },
        { value: 'image', label: 'Image Search' }
      ],
      default: 'web',
      group: 'search'
    },
    
    numResults: {
      type: 'number',
      label: 'Number of Results',
      default: 10,
      min: 1,
      max: 10,
      description: 'Number of results to return (max 10 per request)',
      group: 'search'
    },
    
    startIndex: {
      type: 'number',
      label: 'Start Index',
      default: 1,
      min: 1,
      max: 91,
      description: 'Index of first result (for pagination)',
      group: 'search'
    },
    
    // Filters
    siteSearch: {
      type: 'string',
      label: 'Site Search',
      placeholder: 'example.com',
      description: 'Limit results to a specific site',
      group: 'filters'
    },
    
    exactTerms: {
      type: 'string',
      label: 'Exact Terms',
      placeholder: 'exact phrase',
      description: 'Results must contain this exact phrase',
      group: 'filters'
    },
    
    excludeTerms: {
      type: 'string',
      label: 'Exclude Terms',
      placeholder: 'unwanted terms',
      description: 'Exclude results containing these terms',
      group: 'filters'
    },
    
    dateRestrict: {
      type: 'select',
      label: 'Date Restrict',
      options: [
        { value: '', label: 'Any time' },
        { value: 'd1', label: 'Past 24 hours' },
        { value: 'w1', label: 'Past week' },
        { value: 'm1', label: 'Past month' },
        { value: 'y1', label: 'Past year' }
      ],
      default: '',
      group: 'filters'
    },
    
    // Localization
    language: {
      type: 'select',
      label: 'Language',
      options: [
        { value: '', label: 'Any language' },
        { value: 'en', label: 'English' },
        { value: 'es', label: 'Spanish' },
        { value: 'fr', label: 'French' },
        { value: 'de', label: 'German' },
        { value: 'it', label: 'Italian' },
        { value: 'pt', label: 'Portuguese' },
        { value: 'ja', label: 'Japanese' },
        { value: 'ko', label: 'Korean' },
        { value: 'zh', label: 'Chinese' }
      ],
      default: '',
      group: 'localization'
    },
    
    country: {
      type: 'select',
      label: 'Country',
      options: [
        { value: '', label: 'Any country' },
        { value: 'US', label: 'United States' },
        { value: 'GB', label: 'United Kingdom' },
        { value: 'CA', label: 'Canada' },
        { value: 'AU', label: 'Australia' },
        { value: 'DE', label: 'Germany' },
        { value: 'FR', label: 'France' },
        { value: 'JP', label: 'Japan' },
        { value: 'IN', label: 'India' }
      ],
      default: '',
      group: 'localization'
    },
    
    // Safety
    safe: {
      type: 'select',
      label: 'Safe Search',
      options: [
        { value: 'off', label: 'Off' },
        { value: 'medium', label: 'Medium' },
        { value: 'high', label: 'High' }
      ],
      default: 'off',
      group: 'safety'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'search', label: 'Search', defaultOpen: true },
    { id: 'filters', label: 'Filters', defaultOpen: false },
    { id: 'localization', label: 'Localization', defaultOpen: false },
    { id: 'safety', label: 'Safety', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Basic Web Search',
      config: {
        query: 'nodejs best practices',
        searchType: 'web',
        numResults: 10
      }
    },
    {
      name: 'Site-Specific Search',
      config: {
        query: 'react hooks',
        siteSearch: 'reactjs.org',
        numResults: 5
      }
    },
    {
      name: 'Image Search',
      config: {
        query: 'sunset landscape',
        searchType: 'image',
        safe: 'high'
      }
    }
  ]
};

export default googleSearchSchema;
