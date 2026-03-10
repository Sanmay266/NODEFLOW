/**
 * Spotify Node Schema
 * Full Spotify Web API integration for music, playlists, and playback
 */

import { COMMON_FIELDS } from '../common-fields.js';

const spotifySchema = {
  type: 'spotify',
  category: 'integrations',
  name: 'Spotify',
  description: 'Spotify: search, playlists, library, playback control, recommendations',
  icon: '🎵',
  color: '#1DB954',
  
  hasErrorPort: true,
  credentialType: 'spotify',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    credentialId: {
      type: 'credential',
      label: 'Spotify Credential',
      required: true,
      provider: 'spotify',
      scope: 'user-read-private,user-library-read,user-library-modify,playlist-read-private,playlist-modify-public,playlist-modify-private,user-read-playback-state,user-modify-playback-state',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'search', label: 'Search' },
        { value: 'track', label: 'Track' },
        { value: 'album', label: 'Album' },
        { value: 'artist', label: 'Artist' },
        { value: 'playlist', label: 'Playlist' },
        { value: 'library', label: 'Library' },
        { value: 'player', label: 'Player/Playback' },
        { value: 'user', label: 'User' },
        { value: 'browse', label: 'Browse/Discover' }
      ],
      default: 'search',
      group: 'operation'
    },
    
    // Search Operations
    searchOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'searchTracks', label: 'Search Tracks' },
        { value: 'searchAlbums', label: 'Search Albums' },
        { value: 'searchArtists', label: 'Search Artists' },
        { value: 'searchPlaylists', label: 'Search Playlists' },
        { value: 'searchShows', label: 'Search Podcasts' },
        { value: 'searchEpisodes', label: 'Search Episodes' },
        { value: 'searchAll', label: 'Search All Types' }
      ],
      default: 'searchTracks',
      showIf: { resource: 'search' },
      group: 'operation'
    },
    
    // Track Operations
    trackOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Track' },
        { value: 'getMultiple', label: 'Get Multiple Tracks' },
        { value: 'getAudioFeatures', label: 'Get Audio Features' },
        { value: 'getAudioAnalysis', label: 'Get Audio Analysis' },
        { value: 'getRecommendations', label: 'Get Recommendations' }
      ],
      default: 'get',
      showIf: { resource: 'track' },
      group: 'operation'
    },
    
    // Album Operations
    albumOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Album' },
        { value: 'getMultiple', label: 'Get Multiple Albums' },
        { value: 'getTracks', label: 'Get Album Tracks' },
        { value: 'getNewReleases', label: 'Get New Releases' }
      ],
      default: 'get',
      showIf: { resource: 'album' },
      group: 'operation'
    },
    
    // Artist Operations
    artistOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Artist' },
        { value: 'getMultiple', label: 'Get Multiple Artists' },
        { value: 'getTopTracks', label: 'Get Top Tracks' },
        { value: 'getAlbums', label: 'Get Albums' },
        { value: 'getRelatedArtists', label: 'Get Related Artists' }
      ],
      default: 'get',
      showIf: { resource: 'artist' },
      group: 'operation'
    },
    
    // Playlist Operations
    playlistOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'get', label: 'Get Playlist' },
        { value: 'getTracks', label: 'Get Playlist Tracks' },
        { value: 'create', label: 'Create Playlist' },
        { value: 'update', label: 'Update Playlist Details' },
        { value: 'addTracks', label: 'Add Tracks' },
        { value: 'removeTracks', label: 'Remove Tracks' },
        { value: 'reorderTracks', label: 'Reorder Tracks' },
        { value: 'replaceAllTracks', label: 'Replace All Tracks' },
        { value: 'uploadCover', label: 'Upload Cover Image' },
        { value: 'getUserPlaylists', label: 'Get User Playlists' },
        { value: 'getFeatured', label: 'Get Featured Playlists' },
        { value: 'getCategoryPlaylists', label: 'Get Category Playlists' }
      ],
      default: 'get',
      showIf: { resource: 'playlist' },
      group: 'operation'
    },
    
    // Library Operations
    libraryOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getSavedTracks', label: 'Get Saved Tracks' },
        { value: 'saveTracks', label: 'Save Tracks' },
        { value: 'removeTracks', label: 'Remove Saved Tracks' },
        { value: 'checkSavedTracks', label: 'Check Saved Tracks' },
        { value: 'getSavedAlbums', label: 'Get Saved Albums' },
        { value: 'saveAlbums', label: 'Save Albums' },
        { value: 'removeAlbums', label: 'Remove Saved Albums' },
        { value: 'getFollowedArtists', label: 'Get Followed Artists' },
        { value: 'followArtists', label: 'Follow Artists' },
        { value: 'unfollowArtists', label: 'Unfollow Artists' },
        { value: 'followPlaylist', label: 'Follow Playlist' },
        { value: 'unfollowPlaylist', label: 'Unfollow Playlist' }
      ],
      default: 'getSavedTracks',
      showIf: { resource: 'library' },
      group: 'operation'
    },
    
    // Player Operations
    playerOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getPlaybackState', label: 'Get Playback State' },
        { value: 'getCurrentTrack', label: 'Get Currently Playing' },
        { value: 'getDevices', label: 'Get Available Devices' },
        { value: 'getRecentlyPlayed', label: 'Get Recently Played' },
        { value: 'getQueue', label: 'Get Queue' },
        { value: 'play', label: 'Start/Resume Playback' },
        { value: 'pause', label: 'Pause Playback' },
        { value: 'next', label: 'Skip to Next' },
        { value: 'previous', label: 'Skip to Previous' },
        { value: 'seek', label: 'Seek to Position' },
        { value: 'setVolume', label: 'Set Volume' },
        { value: 'setRepeat', label: 'Set Repeat Mode' },
        { value: 'setShuffle', label: 'Toggle Shuffle' },
        { value: 'transferPlayback', label: 'Transfer Playback' },
        { value: 'addToQueue', label: 'Add to Queue' }
      ],
      default: 'getPlaybackState',
      showIf: { resource: 'player' },
      group: 'operation'
    },
    
    // User Operations
    userOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getCurrentUser', label: 'Get Current User' },
        { value: 'getUser', label: 'Get User Profile' },
        { value: 'getTopTracks', label: 'Get Top Tracks' },
        { value: 'getTopArtists', label: 'Get Top Artists' }
      ],
      default: 'getCurrentUser',
      showIf: { resource: 'user' },
      group: 'operation'
    },
    
    // Browse Operations
    browseOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'getNewReleases', label: 'Get New Releases' },
        { value: 'getFeaturedPlaylists', label: 'Get Featured Playlists' },
        { value: 'getCategories', label: 'Get Categories' },
        { value: 'getCategory', label: 'Get Category' },
        { value: 'getRecommendations', label: 'Get Recommendations' },
        { value: 'getGenreSeeds', label: 'Get Available Genres' }
      ],
      default: 'getNewReleases',
      showIf: { resource: 'browse' },
      group: 'operation'
    },
    
    // Search Fields
    query: {
      type: 'string',
      label: 'Search Query',
      placeholder: 'artist:Beatles track:Yesterday',
      description: 'Search query with optional filters. Examples: "artist:Beatles track:Yesterday", "album:Abbey Road", "genre:rock year:1969-1970", "remaster track:Bohemian Rhapsody"',
      showIf: { resource: 'search' },
      group: 'search'
    },
    
    // ID Fields
    trackId: {
      type: 'string',
      label: 'Track ID',
      placeholder: '4uLU6hMCjMI75M1A2tKUQC',
      showIf: { 
        resource: ['track', 'player'],
        trackOperation: ['get', 'getAudioFeatures', 'getAudioAnalysis'],
        playerOperation: 'addToQueue'
      },
      group: 'ids'
    },
    
    trackIds: {
      type: 'string',
      label: 'Track IDs',
      placeholder: 'id1,id2,id3',
      description: 'Comma-separated track IDs (max 50)',
      showIf: { 
        resource: ['track', 'library', 'playlist'],
        trackOperation: 'getMultiple',
        libraryOperation: ['saveTracks', 'removeTracks', 'checkSavedTracks'],
        playlistOperation: ['addTracks', 'removeTracks', 'replaceAllTracks']
      },
      group: 'ids'
    },
    
    albumId: {
      type: 'string',
      label: 'Album ID',
      placeholder: '4aawyAB9vmqN3uQ7FjRGTy',
      showIf: { resource: 'album', albumOperation: ['get', 'getTracks'] },
      group: 'ids'
    },
    
    albumIds: {
      type: 'string',
      label: 'Album IDs',
      placeholder: 'id1,id2,id3',
      description: 'Comma-separated album IDs (max 20)',
      showIf: { 
        resource: ['album', 'library'],
        albumOperation: 'getMultiple',
        libraryOperation: ['saveAlbums', 'removeAlbums']
      },
      group: 'ids'
    },
    
    artistId: {
      type: 'string',
      label: 'Artist ID',
      placeholder: '0oSGxfWSnnOXhD2fKuz2Gy',
      showIf: { resource: 'artist', artistOperation: ['get', 'getTopTracks', 'getAlbums', 'getRelatedArtists'] },
      group: 'ids'
    },
    
    artistIds: {
      type: 'string',
      label: 'Artist IDs',
      placeholder: 'id1,id2,id3',
      description: 'Comma-separated artist IDs (max 50)',
      showIf: { 
        resource: ['artist', 'library'],
        artistOperation: 'getMultiple',
        libraryOperation: ['followArtists', 'unfollowArtists']
      },
      group: 'ids'
    },
    
    playlistId: {
      type: 'string',
      label: 'Playlist ID',
      placeholder: '37i9dQZF1DXcBWIGoYBM5M',
      showIf: { 
        resource: ['playlist', 'library'],
        playlistOperation: ['get', 'getTracks', 'update', 'addTracks', 'removeTracks', 'reorderTracks', 'replaceAllTracks', 'uploadCover'],
        libraryOperation: ['followPlaylist', 'unfollowPlaylist']
      },
      group: 'ids'
    },
    
    userId: {
      type: 'string',
      label: 'User ID',
      placeholder: 'spotify_user_id',
      showIf: { 
        resource: ['user', 'playlist'],
        userOperation: 'getUser',
        playlistOperation: 'getUserPlaylists'
      },
      group: 'ids'
    },
    
    categoryId: {
      type: 'string',
      label: 'Category ID',
      placeholder: 'party',
      showIf: { 
        resource: ['browse', 'playlist'],
        browseOperation: ['getCategory'],
        playlistOperation: 'getCategoryPlaylists'
      },
      group: 'ids'
    },
    
    // Playlist Fields
    playlistName: {
      type: 'string',
      label: 'Playlist Name',
      placeholder: 'My Awesome Playlist',
      showIf: { resource: 'playlist', playlistOperation: ['create', 'update'] },
      group: 'playlist'
    },
    
    playlistDescription: {
      type: 'textarea',
      label: 'Description',
      placeholder: 'A collection of my favorite songs',
      showIf: { resource: 'playlist', playlistOperation: ['create', 'update'] },
      group: 'playlist'
    },
    
    playlistPublic: {
      type: 'toggle',
      label: 'Public',
      default: true,
      showIf: { resource: 'playlist', playlistOperation: ['create', 'update'] },
      group: 'playlist'
    },
    
    playlistCollaborative: {
      type: 'toggle',
      label: 'Collaborative',
      default: false,
      showIf: { resource: 'playlist', playlistOperation: ['create', 'update'] },
      group: 'playlist'
    },
    
    position: {
      type: 'number',
      label: 'Position',
      default: 0,
      description: 'Position to insert tracks (0 = beginning)',
      showIf: { resource: 'playlist', playlistOperation: ['addTracks', 'reorderTracks'] },
      group: 'playlist'
    },
    
    rangeStart: {
      type: 'number',
      label: 'Range Start',
      description: 'Start position of tracks to move',
      showIf: { resource: 'playlist', playlistOperation: 'reorderTracks' },
      group: 'playlist'
    },
    
    rangeLength: {
      type: 'number',
      label: 'Range Length',
      default: 1,
      description: 'Number of tracks to move',
      showIf: { resource: 'playlist', playlistOperation: 'reorderTracks' },
      group: 'playlist'
    },
    
    coverImage: {
      type: 'textarea',
      label: 'Cover Image (Base64)',
      placeholder: 'Base64 encoded JPEG image',
      description: 'Base64 encoded JPEG image (max 256KB)',
      showIf: { resource: 'playlist', playlistOperation: 'uploadCover' },
      group: 'playlist'
    },
    
    // Player Fields
    deviceId: {
      type: 'string',
      label: 'Device ID',
      placeholder: 'Device ID from getDevices',
      showIf: { resource: 'player', playerOperation: ['play', 'transferPlayback'] },
      group: 'player'
    },
    
    contextUri: {
      type: 'string',
      label: 'Context URI',
      placeholder: 'spotify:album:xxx or spotify:playlist:xxx',
      description: 'Album, artist, or playlist URI to play',
      showIf: { resource: 'player', playerOperation: 'play' },
      group: 'player'
    },
    
    uris: {
      type: 'string',
      label: 'Track URIs',
      placeholder: 'spotify:track:xxx,spotify:track:yyy',
      description: 'Comma-separated track URIs to play',
      showIf: { resource: 'player', playerOperation: 'play' },
      group: 'player'
    },
    
    positionMs: {
      type: 'number',
      label: 'Position (ms)',
      default: 0,
      description: 'Position in milliseconds',
      showIf: { resource: 'player', playerOperation: ['play', 'seek'] },
      group: 'player'
    },
    
    volumePercent: {
      type: 'number',
      label: 'Volume (%)',
      default: 50,
      min: 0,
      max: 100,
      showIf: { resource: 'player', playerOperation: 'setVolume' },
      group: 'player'
    },
    
    repeatState: {
      type: 'select',
      label: 'Repeat Mode',
      options: [
        { value: 'off', label: 'Off' },
        { value: 'track', label: 'Track' },
        { value: 'context', label: 'Context (Album/Playlist)' }
      ],
      default: 'off',
      showIf: { resource: 'player', playerOperation: 'setRepeat' },
      group: 'player'
    },
    
    shuffleState: {
      type: 'toggle',
      label: 'Shuffle',
      default: false,
      showIf: { resource: 'player', playerOperation: 'setShuffle' },
      group: 'player'
    },
    
    // Recommendations Fields
    seedTracks: {
      type: 'string',
      label: 'Seed Tracks',
      placeholder: 'track_id1,track_id2',
      description: 'Up to 5 track IDs',
      showIf: { 
        resource: ['track', 'browse'],
        trackOperation: 'getRecommendations',
        browseOperation: 'getRecommendations'
      },
      group: 'recommendations'
    },
    
    seedArtists: {
      type: 'string',
      label: 'Seed Artists',
      placeholder: 'artist_id1,artist_id2',
      description: 'Up to 5 artist IDs',
      showIf: { 
        resource: ['track', 'browse'],
        trackOperation: 'getRecommendations',
        browseOperation: 'getRecommendations'
      },
      group: 'recommendations'
    },
    
    seedGenres: {
      type: 'string',
      label: 'Seed Genres',
      placeholder: 'pop,rock,electronic',
      description: 'Up to 5 genres (use getGenreSeeds for available)',
      showIf: { 
        resource: ['track', 'browse'],
        trackOperation: 'getRecommendations',
        browseOperation: 'getRecommendations'
      },
      group: 'recommendations'
    },
    
    targetEnergy: {
      type: 'number',
      label: 'Target Energy',
      min: 0,
      max: 1,
      description: '0.0 to 1.0',
      showIf: { 
        resource: ['track', 'browse'],
        trackOperation: 'getRecommendations',
        browseOperation: 'getRecommendations'
      },
      group: 'recommendations'
    },
    
    targetDanceability: {
      type: 'number',
      label: 'Target Danceability',
      min: 0,
      max: 1,
      description: '0.0 to 1.0',
      showIf: { 
        resource: ['track', 'browse'],
        trackOperation: 'getRecommendations',
        browseOperation: 'getRecommendations'
      },
      group: 'recommendations'
    },
    
    targetValence: {
      type: 'number',
      label: 'Target Valence (Mood)',
      min: 0,
      max: 1,
      description: '0.0 (sad) to 1.0 (happy)',
      showIf: { 
        resource: ['track', 'browse'],
        trackOperation: 'getRecommendations',
        browseOperation: 'getRecommendations'
      },
      group: 'recommendations'
    },
    
    // User Top Items
    timeRange: {
      type: 'select',
      label: 'Time Range',
      options: [
        { value: 'short_term', label: 'Last 4 Weeks' },
        { value: 'medium_term', label: 'Last 6 Months' },
        { value: 'long_term', label: 'All Time' }
      ],
      default: 'medium_term',
      showIf: { resource: 'user', userOperation: ['getTopTracks', 'getTopArtists'] },
      group: 'user'
    },
    
    // Localization
    market: {
      type: 'string',
      label: 'Market',
      default: 'US',
      placeholder: 'US, GB, DE, etc.',
      description: 'ISO 3166-1 alpha-2 country code',
      group: 'localization'
    },
    
    locale: {
      type: 'string',
      label: 'Locale',
      placeholder: 'en_US',
      description: 'Locale for category names',
      showIf: { resource: 'browse' },
      group: 'localization'
    },
    
    // Pagination
    limit: {
      type: 'number',
      label: 'Limit',
      default: 20,
      min: 1,
      max: 50,
      group: 'pagination'
    },
    
    offset: {
      type: 'number',
      label: 'Offset',
      default: 0,
      min: 0,
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'search', label: 'Search', defaultOpen: true },
    { id: 'ids', label: 'IDs', defaultOpen: true },
    { id: 'playlist', label: 'Playlist', defaultOpen: true },
    { id: 'player', label: 'Player', defaultOpen: true },
    { id: 'recommendations', label: 'Recommendations', defaultOpen: false },
    { id: 'user', label: 'User', defaultOpen: true },
    { id: 'localization', label: 'Localization', defaultOpen: false },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Search Tracks',
      config: {
        resource: 'search',
        searchOperation: 'searchTracks',
        query: 'artist:Beatles',
        limit: 20
      }
    },
    {
      name: 'Create Playlist',
      config: {
        resource: 'playlist',
        playlistOperation: 'create',
        playlistName: 'My Workflow Playlist',
        playlistDescription: 'Created by NodeFlow',
        playlistPublic: false
      }
    },
    {
      name: 'Get Recommendations',
      config: {
        resource: 'browse',
        browseOperation: 'getRecommendations',
        seedGenres: 'pop,electronic',
        targetEnergy: 0.8,
        limit: 20
      }
    }
  ]
};

export default spotifySchema;
