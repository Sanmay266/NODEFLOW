/**
 * Spotify Node
 * Full Spotify Web API integration: search, tracks, albums, artists, playlists, library, player, user, browse
 */

const ActionNode = require('../ActionNode');
const https = require('https');

class SpotifyNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);

    // Rate limiting state
    this.lastRequestTime = null;
    this.requestCount = 0;
    this.rateLimitWindow = 30000;
    this.maxRequestsPerWindow = 100;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.resource = config.resource || 'search';
    this.operation = config.searchOperation || config.trackOperation || config.albumOperation ||
                     config.artistOperation || config.playlistOperation || config.libraryOperation ||
                     config.playerOperation || config.userOperation || config.browseOperation ||
                     config.operation || 'searchTracks';
    this.limit = config.limit || 20;
    this.offset = config.offset || 0;
    this.market = config.market || 'US';
  }

  async performExecution(inputs, context) {

    const inputData = this.extractInputData(inputs);
    const credentials = context.getNodeCredentials?.(this.id);
    const accessToken = credentials?.data?.accessToken || this.config.accessToken;

    if (!accessToken) {
      throw new Error('Spotify access token is required');
    }

    try {
      let result;
      const c = this.config;
      const d = inputData;
      const resolve = (field) => this.processTemplate(c[field] || d[field] || '', inputs, context);

      switch (this.resource) {
        case 'search':
          result = await this.executeSearch(resolve, accessToken);
          break;
        case 'track':
          result = await this.executeTrack(resolve, accessToken);
          break;
        case 'album':
          result = await this.executeAlbum(resolve, accessToken);
          break;
        case 'artist':
          result = await this.executeArtist(resolve, accessToken);
          break;
        case 'playlist':
          result = await this.executePlaylist(resolve, accessToken);
          break;
        case 'library':
          result = await this.executeLibrary(resolve, accessToken);
          break;
        case 'player':
          result = await this.executePlayer(resolve, accessToken);
          break;
        case 'user':
          result = await this.executeUser(resolve, accessToken);
          break;
        case 'browse':
          result = await this.executeBrowse(resolve, accessToken);
          break;
        default:
          throw new Error(`Unknown resource: ${this.resource}`);
      }

      return { success: true, resource: this.resource, operation: this.operation, data: result };
    } catch (error) {
      throw new Error(`Spotify API error: ${error.message}`);
    }
  }

  // ===== SEARCH =====
  async executeSearch(resolve, token) {
    const query = resolve('query');
    if (!query) throw new Error('Search query is required');
    const typeMap = {
      searchTracks: 'track', searchAlbums: 'album', searchArtists: 'artist',
      searchPlaylists: 'playlist', searchShows: 'show', searchEpisodes: 'episode',
      searchAll: 'track,album,artist,playlist,show,episode',
    };
    const type = typeMap[this.operation] || 'track';
    const params = new URLSearchParams({ q: query, type, limit: this.limit, offset: this.offset, market: this.market });
    return this.apiGet(token, `/search?${params}`);
  }

  // ===== TRACK =====
  async executeTrack(resolve, token) {
    switch (this.operation) {
      case 'get': return this.apiGet(token, `/tracks/${resolve('trackId')}?market=${this.market}`);
      case 'getMultiple': return this.apiGet(token, `/tracks?ids=${resolve('trackIds')}&market=${this.market}`);
      case 'getAudioFeatures': return this.apiGet(token, `/audio-features/${resolve('trackId')}`);
      case 'getAudioAnalysis': return this.apiGet(token, `/audio-analysis/${resolve('trackId')}`);
      case 'getRecommendations': {
        const params = new URLSearchParams({ limit: this.limit, market: this.market });
        if (this.config.seedTracks) params.set('seed_tracks', this.config.seedTracks);
        if (this.config.seedArtists) params.set('seed_artists', this.config.seedArtists);
        if (this.config.seedGenres) params.set('seed_genres', this.config.seedGenres);
        if (this.config.targetEnergy !== undefined) params.set('target_energy', this.config.targetEnergy);
        if (this.config.targetDanceability !== undefined) params.set('target_danceability', this.config.targetDanceability);
        if (this.config.targetValence !== undefined) params.set('target_valence', this.config.targetValence);
        return this.apiGet(token, `/recommendations?${params}`);
      }
      default: throw new Error(`Unknown track operation: ${this.operation}`);
    }
  }

  // ===== ALBUM =====
  async executeAlbum(resolve, token) {
    switch (this.operation) {
      case 'get': return this.apiGet(token, `/albums/${resolve('albumId')}?market=${this.market}`);
      case 'getMultiple': return this.apiGet(token, `/albums?ids=${resolve('albumIds')}&market=${this.market}`);
      case 'getTracks': return this.apiGet(token, `/albums/${resolve('albumId')}/tracks?market=${this.market}&limit=${this.limit}&offset=${this.offset}`);
      case 'getNewReleases': return this.apiGet(token, `/browse/new-releases?country=${this.market}&limit=${this.limit}&offset=${this.offset}`);
      default: throw new Error(`Unknown album operation: ${this.operation}`);
    }
  }

  // ===== ARTIST =====
  async executeArtist(resolve, token) {
    const id = resolve('artistId');
    switch (this.operation) {
      case 'get': return this.apiGet(token, `/artists/${id}`);
      case 'getMultiple': return this.apiGet(token, `/artists?ids=${resolve('artistIds')}`);
      case 'getTopTracks': return this.apiGet(token, `/artists/${id}/top-tracks?market=${this.market}`);
      case 'getAlbums': return this.apiGet(token, `/artists/${id}/albums?market=${this.market}&limit=${this.limit}&offset=${this.offset}`);
      case 'getRelatedArtists': return this.apiGet(token, `/artists/${id}/related-artists`);
      default: throw new Error(`Unknown artist operation: ${this.operation}`);
    }
  }

  // ===== PLAYLIST =====
  async executePlaylist(resolve, token) {
    const id = resolve('playlistId');
    switch (this.operation) {
      case 'get': return this.apiGet(token, `/playlists/${id}?market=${this.market}`);
      case 'getTracks': return this.apiGet(token, `/playlists/${id}/tracks?market=${this.market}&limit=${this.limit}&offset=${this.offset}`);
      case 'create': {
        const userId = resolve('userId') || 'me';
        return this.apiCall(token, 'POST', `/users/${userId}/playlists`, {
          name: this.config.playlistName || 'New Playlist',
          description: this.config.playlistDescription || '',
          public: this.config.playlistPublic !== false,
          collaborative: this.config.playlistCollaborative === true,
        });
      }
      case 'update': return this.apiCall(token, 'PUT', `/playlists/${id}`, {
        name: this.config.playlistName, description: this.config.playlistDescription,
        public: this.config.playlistPublic, collaborative: this.config.playlistCollaborative,
      });
      case 'addTracks': {
        const uris = (resolve('trackIds') || '').split(',').map(t => t.trim().startsWith('spotify:') ? t.trim() : `spotify:track:${t.trim()}`);
        return this.apiCall(token, 'POST', `/playlists/${id}/tracks`, { uris, position: this.config.position });
      }
      case 'removeTracks': {
        const uris = (resolve('trackIds') || '').split(',').map(t => ({ uri: t.trim().startsWith('spotify:') ? t.trim() : `spotify:track:${t.trim()}` }));
        return this.apiCall(token, 'DELETE', `/playlists/${id}/tracks`, { tracks: uris });
      }
      case 'reorderTracks': return this.apiCall(token, 'PUT', `/playlists/${id}/tracks`, {
        range_start: this.config.rangeStart || 0, range_length: this.config.rangeLength || 1, insert_before: this.config.position || 0,
      });
      case 'replaceAllTracks': {
        const uris = (resolve('trackIds') || '').split(',').map(t => t.trim().startsWith('spotify:') ? t.trim() : `spotify:track:${t.trim()}`);
        return this.apiCall(token, 'PUT', `/playlists/${id}/tracks`, { uris });
      }
      case 'getUserPlaylists': return this.apiGet(token, `/users/${resolve('userId') || 'me'}/playlists?limit=${this.limit}&offset=${this.offset}`);
      case 'getFeatured': return this.apiGet(token, `/browse/featured-playlists?country=${this.market}&limit=${this.limit}&offset=${this.offset}`);
      case 'getCategoryPlaylists': return this.apiGet(token, `/browse/categories/${resolve('categoryId')}/playlists?country=${this.market}&limit=${this.limit}`);
      default: throw new Error(`Unknown playlist operation: ${this.operation}`);
    }
  }

  // ===== LIBRARY =====
  async executeLibrary(resolve, token) {
    switch (this.operation) {
      case 'getSavedTracks': return this.apiGet(token, `/me/tracks?limit=${this.limit}&offset=${this.offset}&market=${this.market}`);
      case 'saveTracks': return this.apiCall(token, 'PUT', `/me/tracks`, { ids: (resolve('trackIds') || '').split(',').map(t => t.trim()) });
      case 'removeTracks': return this.apiCall(token, 'DELETE', `/me/tracks`, { ids: (resolve('trackIds') || '').split(',').map(t => t.trim()) });
      case 'checkSavedTracks': return this.apiGet(token, `/me/tracks/contains?ids=${resolve('trackIds')}`);
      case 'getSavedAlbums': return this.apiGet(token, `/me/albums?limit=${this.limit}&offset=${this.offset}&market=${this.market}`);
      case 'saveAlbums': return this.apiCall(token, 'PUT', `/me/albums`, { ids: (resolve('albumIds') || '').split(',').map(t => t.trim()) });
      case 'removeAlbums': return this.apiCall(token, 'DELETE', `/me/albums`, { ids: (resolve('albumIds') || '').split(',').map(t => t.trim()) });
      case 'getFollowedArtists': return this.apiGet(token, `/me/following?type=artist&limit=${this.limit}`);
      case 'followArtists': return this.apiCall(token, 'PUT', `/me/following?type=artist`, { ids: (resolve('artistIds') || '').split(',').map(t => t.trim()) });
      case 'unfollowArtists': return this.apiCall(token, 'DELETE', `/me/following?type=artist`, { ids: (resolve('artistIds') || '').split(',').map(t => t.trim()) });
      case 'followPlaylist': return this.apiCall(token, 'PUT', `/playlists/${resolve('playlistId')}/followers`, {});
      case 'unfollowPlaylist': return this.apiCall(token, 'DELETE', `/playlists/${resolve('playlistId')}/followers`, null);
      default: throw new Error(`Unknown library operation: ${this.operation}`);
    }
  }

  // ===== PLAYER =====
  async executePlayer(resolve, token) {
    switch (this.operation) {
      case 'getPlaybackState': return this.apiGet(token, `/me/player?market=${this.market}`);
      case 'getCurrentTrack': return this.apiGet(token, `/me/player/currently-playing?market=${this.market}`);
      case 'getDevices': return this.apiGet(token, `/me/player/devices`);
      case 'getRecentlyPlayed': return this.apiGet(token, `/me/player/recently-played?limit=${this.limit}`);
      case 'getQueue': return this.apiGet(token, `/me/player/queue`);
      case 'play': {
        const body = {};
        if (this.config.contextUri) body.context_uri = this.config.contextUri;
        if (this.config.uris) body.uris = this.config.uris.split(',').map(u => u.trim());
        if (this.config.positionMs) body.position_ms = Number(this.config.positionMs);
        const deviceParam = this.config.deviceId ? `?device_id=${this.config.deviceId}` : '';
        return this.apiCall(token, 'PUT', `/me/player/play${deviceParam}`, body);
      }
      case 'pause': return this.apiCall(token, 'PUT', `/me/player/pause`, null);
      case 'next': return this.apiCall(token, 'POST', `/me/player/next`, null);
      case 'previous': return this.apiCall(token, 'POST', `/me/player/previous`, null);
      case 'seek': return this.apiCall(token, 'PUT', `/me/player/seek?position_ms=${this.config.positionMs || 0}`, null);
      case 'setVolume': return this.apiCall(token, 'PUT', `/me/player/volume?volume_percent=${this.config.volumePercent || 50}`, null);
      case 'setRepeat': return this.apiCall(token, 'PUT', `/me/player/repeat?state=${this.config.repeatState || 'off'}`, null);
      case 'setShuffle': return this.apiCall(token, 'PUT', `/me/player/shuffle?state=${this.config.shuffleState || false}`, null);
      case 'transferPlayback': return this.apiCall(token, 'PUT', `/me/player`, { device_ids: [resolve('deviceId')] });
      case 'addToQueue': return this.apiCall(token, 'POST', `/me/player/queue?uri=spotify:track:${resolve('trackId')}`, null);
      default: throw new Error(`Unknown player operation: ${this.operation}`);
    }
  }

  // ===== USER =====
  async executeUser(resolve, token) {
    switch (this.operation) {
      case 'getCurrentUser': return this.apiGet(token, `/me`);
      case 'getUser': return this.apiGet(token, `/users/${resolve('userId')}`);
      case 'getTopTracks': return this.apiGet(token, `/me/top/tracks?time_range=${this.config.timeRange || 'medium_term'}&limit=${this.limit}&offset=${this.offset}`);
      case 'getTopArtists': return this.apiGet(token, `/me/top/artists?time_range=${this.config.timeRange || 'medium_term'}&limit=${this.limit}&offset=${this.offset}`);
      default: throw new Error(`Unknown user operation: ${this.operation}`);
    }
  }

  // ===== BROWSE =====
  async executeBrowse(resolve, token) {
    switch (this.operation) {
      case 'getNewReleases': return this.apiGet(token, `/browse/new-releases?country=${this.market}&limit=${this.limit}&offset=${this.offset}`);
      case 'getFeaturedPlaylists': return this.apiGet(token, `/browse/featured-playlists?country=${this.market}&limit=${this.limit}&offset=${this.offset}`);
      case 'getCategories': return this.apiGet(token, `/browse/categories?country=${this.market}&locale=${this.config.locale || ''}&limit=${this.limit}&offset=${this.offset}`);
      case 'getCategory': return this.apiGet(token, `/browse/categories/${resolve('categoryId')}?country=${this.market}`);
      case 'getRecommendations': {
        const params = new URLSearchParams({ limit: this.limit, market: this.market });
        if (this.config.seedTracks) params.set('seed_tracks', this.config.seedTracks);
        if (this.config.seedArtists) params.set('seed_artists', this.config.seedArtists);
        if (this.config.seedGenres) params.set('seed_genres', this.config.seedGenres);
        if (this.config.targetEnergy !== undefined) params.set('target_energy', this.config.targetEnergy);
        if (this.config.targetDanceability !== undefined) params.set('target_danceability', this.config.targetDanceability);
        if (this.config.targetValence !== undefined) params.set('target_valence', this.config.targetValence);
        return this.apiGet(token, `/recommendations?${params}`);
      }
      case 'getGenreSeeds': return this.apiGet(token, `/recommendations/available-genre-seeds`);
      default: throw new Error(`Unknown browse operation: ${this.operation}`);
    }
  }

  // ===== HTTP HELPERS =====
  async apiGet(accessToken, path) {
    return this.apiCall(accessToken, 'GET', path, null);
  }

  async apiCall(accessToken, method, path, body) {
    await this.checkRateLimit();

    return new Promise((resolve, reject) => {
      const options = {
        hostname: 'api.spotify.com',
        path: `/v1${path}`,
        method,
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            if (res.statusCode === 429) {
              const retryAfter = res.headers['retry-after'] || 60;
              reject(new Error(`Rate limit exceeded. Retry after ${retryAfter}s.`));
              return;
            }
            if (res.statusCode === 204 || !data) {
              resolve({ success: true });
              return;
            }
            const json = JSON.parse(data);
            if (json.error) {
              reject(new Error(json.error.message));
            } else {
              resolve(json);
            }
          } catch (e) {
            reject(new Error('Invalid JSON response'));
          }
        });
      });

      req.on('error', reject);
      if (body && method !== 'GET') {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  async checkRateLimit() {
    const now = Date.now();
    if (this.lastRequestTime && (now - this.lastRequestTime) > this.rateLimitWindow) {
      this.requestCount = 0;
    }
    if (this.requestCount >= this.maxRequestsPerWindow) {
      const waitTime = this.rateLimitWindow - (now - this.lastRequestTime);
      if (waitTime > 0) {
        await new Promise(resolve => setTimeout(resolve, waitTime));
        this.requestCount = 0;
      }
    }
    if (this.lastRequestTime) {
      const elapsed = now - this.lastRequestTime;
      if (elapsed < 100) await new Promise(resolve => setTimeout(resolve, 100 - elapsed));
    }
    this.lastRequestTime = Date.now();
    this.requestCount++;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Spotify',
      description: 'Spotify: search, playlists, library, playback control, recommendations',
      icon: '🎵',
      color: '#1DB954',
      category: 'integrations',
      credentials: { required: true, type: 'oauth2', provider: 'spotify' },
    };
  }
}

module.exports = SpotifyNode;
