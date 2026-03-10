/**
 * Google Search Node - Search Engine Integration
 * Uses Google Custom Search API for web searches
 */

const ActionNode = require('../ActionNode');

let fetch;

class GoogleSearchNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);
    
    this.apiUrl = 'https://www.googleapis.com/customsearch/v1';
    this.operationsCount = 0;
    this.operationsSuccessful = 0;
    this.operationsFailed = 0;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.apiKey = config.apiKey || '';
    this.searchEngineId = config.searchEngineId || '';
    this.query = config.query || '';
    this.numResults = config.numResults || 10;
    this.startIndex = config.startIndex || 1;
    this.searchType = config.searchType || 'web';
    this.language = config.language || '';
    this.country = config.country || '';
    this.dateRestrict = config.dateRestrict || '';
    this.exactTerms = config.exactTerms || '';
    this.excludeTerms = config.excludeTerms || '';
    this.siteSearch = config.siteSearch || '';
    this.safe = config.safe || 'off';
  }

  async ensureFetch() {
    if (!fetch) {
      const nodeFetch = await import('node-fetch');
      fetch = nodeFetch.default;
    }
  }

  async performExecution(inputs, context) {
    await this.ensureFetch();
    
    const inputData = this.extractInputData(inputs);
    
    let apiKey = this.apiKey;
    let searchEngineId = this.searchEngineId;
    
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.apiKey) {
      apiKey = credentials.data.apiKey;
    }
    if (credentials?.data?.searchEngineId) {
      searchEngineId = credentials.data.searchEngineId;
    }

    if (!apiKey) {
      throw new Error('Google API key is required');
    }
    if (!searchEngineId) {
      throw new Error('Google Custom Search Engine ID is required');
    }

    const query = this.processTemplate(this.query || inputData.query || '', {}, context);
    if (!query) {
      throw new Error('Search query is required');
    }

    try {
      const params = new URLSearchParams({
        key: apiKey,
        cx: searchEngineId,
        q: query,
        num: Math.min(this.numResults || 10, 10),
        start: this.startIndex || 1,
      });

      // Optional parameters
      if (this.searchType === 'image') {
        params.append('searchType', 'image');
      }
      if (this.language) {
        params.append('lr', `lang_${this.language}`);
      }
      if (this.country) {
        params.append('cr', `country${this.country}`);
      }
      if (this.dateRestrict) {
        params.append('dateRestrict', this.dateRestrict);
      }
      if (this.exactTerms) {
        params.append('exactTerms', this.exactTerms);
      }
      if (this.excludeTerms) {
        params.append('excludeTerms', this.excludeTerms);
      }
      if (this.siteSearch) {
        params.append('siteSearch', this.siteSearch);
      }
      if (this.safe !== 'off') {
        params.append('safe', this.safe);
      }

      const url = `${this.apiUrl}?${params.toString()}`;
      const response = await fetch(url);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || `Google API error: ${response.status}`);
      }

      this.operationsCount++;
      this.operationsSuccessful++;

      // Format results
      const results = (data.items || []).map(item => ({
        title: item.title,
        link: item.link,
        snippet: item.snippet,
        displayLink: item.displayLink,
        formattedUrl: item.formattedUrl,
        image: item.image || null,
        pagemap: item.pagemap || null,
      }));

      return {
        success: true,
        query,
        totalResults: data.searchInformation?.totalResults || '0',
        searchTime: data.searchInformation?.searchTime || 0,
        results,
        resultCount: results.length,
      };

    } catch (error) {
      this.operationsCount++;
      this.operationsFailed++;
      this.logger.error('Google Search failed', error);
      throw new Error(`Google Search failed: ${error.message}`);
    }
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Google Search',
      description: 'Search the web using Google Custom Search API',
      icon: '🔍',
      color: '#4285F4',
      category: 'integrations',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      credentials: {
        required: true,
        type: 'apiKey',
        provider: 'google-search',
      },
    };
  }

  getStatus() {
    return {
      ...super.getStatus(),
      operationsCount: this.operationsCount,
      operationsSuccessful: this.operationsSuccessful,
      operationsFailed: this.operationsFailed,
    };
  }
}

module.exports = GoogleSearchNode;
