/**
 * Node Logo Components
 * Uses Simple Icons CDN for official brand logos
 * https://simpleicons.org/
 */

import React from 'react';

// Simple Icons CDN base URL
const SIMPLE_ICONS_CDN = 'https://cdn.simpleicons.org';

// Brand icon mapping to Simple Icons slugs
// Find slugs at: https://simpleicons.org/
const BRAND_ICONS = {
  // Messaging & Communication
  'whatsapp': { slug: 'whatsapp', color: '25D366' },
  'telegram': { slug: 'telegram', color: '26A5E4' },
  'discord': { slug: 'discord', color: '5865F2' },

  // Google Services
  'gmail': { slug: 'gmail', color: 'EA4335' },
  'google-sheets': { slug: 'googlesheets', color: '34A853' },
  'google-drive': { slug: 'googledrive', color: '4285F4' },
  'google-calendar': { slug: 'googlecalendar', color: '4285F4' },
  'google-docs': { slug: 'googledocs', color: '4285F4' },
  'google-forms': { slug: 'googleforms', color: '7248B9' },
  'google-tasks': { slug: 'googletasks', color: '4285F4' },
  'google-contacts': { slug: 'google', color: '4285F4' },
  'google-search': { slug: 'google', color: '4285F4' },

  // Social Media
  'instagram': { slug: 'instagram', color: 'E4405F' },
  'x': { slug: 'x', color: '000000' },
  'twitter': { slug: 'x', color: '000000' },

  // Development & DevOps
  'github': { slug: 'github', color: '181717' },
  'gitlab': { slug: 'gitlab', color: 'FC6D26' },
  'jira': { slug: 'jira', color: '0052CC' },
  'linear': { slug: 'linear', color: '5E6AD2' },
  'notion': { slug: 'notion', color: '000000' },

  // Databases
  'mongodb': { slug: 'mongodb', color: '47A248' },
  'mysql': { slug: 'mysql', color: '4479A1' },

  // Cloud Storage
  'dropbox': { slug: 'dropbox', color: '0061FF' },
  'airtable': { slug: 'airtable', color: '18BFFF' },

  // Payment & E-commerce
  'stripe': { slug: 'stripe', color: '635BFF' },
  'paypal': { slug: 'paypal', color: '003087' },

  // Email & Marketing
  'hubspot': { slug: 'hubspot', color: 'FF7A59' },

  // Media & Entertainment
  'spotify': { slug: 'spotify', color: '1DB954' },

  // Other Services
  'twilio': { slug: 'twilio', color: 'F22F46' },

  // Analytics & Data
  'google-analytics': { slug: 'googleanalytics', color: 'E37400' },

  // Storage & Infrastructure
  'postgres': { slug: 'postgresql', color: '4169E1' },
  'redis': { slug: 'redis', color: 'DC382D' },
};

// Generic node icons (using Lucide-style SVGs for non-brand nodes)
const GENERIC_ICONS = {
  'webhook-trigger': { icon: 'webhook', color: '6366F1' },
  'schedule-trigger': { icon: 'clock', color: '8B5CF6' },
  'manual-trigger': { icon: 'play', color: '10B981' },
  'email-trigger': { icon: 'mail', color: 'EA4335' },
  'http-request': { icon: 'globe', color: '3B82F6' },
  'http-response': { icon: 'send', color: '3B82F6' },
  'code': { icon: 'code', color: '8B5CF6' },
  'json-transform': { icon: 'braces', color: 'F59E0B' },
  'filter': { icon: 'filter', color: '8B5CF6' },
  'set': { icon: 'variable', color: '3B82F6' },
  'split': { icon: 'split', color: '10B981' },
  'aggregate': { icon: 'combine', color: 'EC4899' },
  'merge': { icon: 'merge', color: '6366F1' },
  'if-else': { icon: 'git-branch', color: 'F59E0B' },
  'switch': { icon: 'route', color: 'F59E0B' },
  'loop': { icon: 'repeat', color: '8B5CF6' },
  'wait': { icon: 'timer', color: '6B7280' },
  'stop': { icon: 'square', color: 'EF4444' },
  'retry': { icon: 'refresh-cw', color: 'F59E0B' },
  'compare': { icon: 'scale', color: '6366F1' },
  'math': { icon: 'calculator', color: '10B981' },
  'regex': { icon: 'regex', color: 'EC4899' },
  'crypto': { icon: 'lock', color: '6366F1' },
  'compress': { icon: 'archive', color: '8B5CF6' },
  'xml-parser': { icon: 'file-code', color: 'F59E0B' },
  'qr-code': { icon: 'qr-code', color: '000000' },
  'edit-image': { icon: 'image', color: 'EC4899' },
  'csv-parser': { icon: 'file-text', color: '10B981' },
  'date-time': { icon: 'clock', color: '8B5CF6' },
  'text-transform': { icon: 'type', color: 'F59E0B' },
  'error-trigger': { icon: 'alert-triangle', color: 'EF4444' },

  // Embedded Brand Icons (for offline/fallback use)
  'slack': { icon: 'brand-slack', color: '4A154B' },
  'linkedin': { icon: 'brand-linkedin', color: '0A66C2' },
  'microsoft-teams': { icon: 'brand-teams', color: '6264A7' },
  'sendgrid': { icon: 'brand-sendgrid', color: '1A82E2' },
  'aws-s3': { icon: 'brand-aws-s3', color: '569A31' },
  'youtube': { icon: 'brand-youtube', color: 'FF0000' },
};

// BrandIcon - Renders official brand icon from Simple Icons CDN with fallback
export const BrandIcon = ({ brand, size = 24, className = '', FallbackIcon = null }) => {
  const brandConfig = BRAND_ICONS[brand];

  // If no brand config, show generic icon
  if (!brandConfig) {
    return <GenericIcon type={brand} size={size} className={className} FallbackIcon={FallbackIcon} />;
  }

  const iconUrl = `${SIMPLE_ICONS_CDN}/${brandConfig.slug}/${brandConfig.color}`;

  return (
    <img
      src={iconUrl}
      alt={brand}
      width={size}
      height={size}
      className={className}
      style={{ objectFit: 'contain' }}
    />
  );
};

/**
 * GenericIcon - SVG icons for non-brand nodes
 */
export const GenericIcon = ({ type, size = 24, className = '', FallbackIcon = null }) => {
  const config = GENERIC_ICONS[type];

  // If no config and a FallbackIcon is provided, render it instead of a box
  if (!config && FallbackIcon) {
    return <FallbackIcon size={size} className={className} style={{ color: '#6B7280' }} />;
  }

  const resolvedConfig = config || { icon: 'box', color: '6B7280' };
  const color = `#${resolvedConfig.color}`;

  const icons = {
    webhook: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 16.98h-5.99c-1.1 0-1.95.94-2.48 1.9A4 4 0 0 1 2 17c.01-.7.2-1.4.57-2" />
        <path d="m6 17 3.13-5.78c.53-.97.1-2.18-.5-3.1a4 4 0 1 1 6.89-4.06" />
        <path d="m12 6 3.13 5.73C15.66 12.7 16.9 13 18 13a4 4 0 0 1 0 8" />
      </svg>
    ),
    clock: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
    play: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none">
        <polygon points="5 3 19 12 5 21 5 3" />
      </svg>
    ),
    mail: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="20" height="16" x="2" y="4" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    ),
    globe: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
        <path d="M2 12h20" />
      </svg>
    ),
    send: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m22 2-7 20-4-9-9-4Z" />
        <path d="M22 2 11 13" />
      </svg>
    ),
    code: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    ),
    braces: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1" />
        <path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
      </svg>
    ),
    filter: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
      </svg>
    ),
    variable: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 21s-4-3-4-9 4-9 4-9" />
        <path d="M16 3s4 3 4 9-4 9-4 9" />
        <line x1="15" x2="9" y1="9" y2="15" />
        <line x1="9" x2="15" y1="9" y2="15" />
      </svg>
    ),
    split: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 3h5v5" />
        <path d="M8 3H3v5" />
        <path d="M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3" />
        <path d="m15 9 6-6" />
      </svg>
    ),
    combine: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="8" height="8" x="2" y="2" rx="2" />
        <path d="M14 2c1.1 0 2 .9 2 2v4c0 1.1-.9 2-2 2" />
        <path d="M20 2c1.1 0 2 .9 2 2v4c0 1.1-.9 2-2 2" />
        <path d="M10 18H5c-1.7 0-3-1.3-3-3v-1" />
        <polyline points="7 21 10 18 7 15" />
        <rect width="8" height="8" x="14" y="14" rx="2" />
      </svg>
    ),
    merge: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m8 6 4-4 4 4" />
        <path d="M12 2v10.3a4 4 0 0 1-1.172 2.872L4 22" />
        <path d="m20 22-5-5" />
      </svg>
    ),
    'git-branch': (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="6" x2="6" y1="3" y2="15" />
        <circle cx="18" cy="6" r="3" />
        <circle cx="6" cy="18" r="3" />
        <path d="M18 9a9 9 0 0 1-9 9" />
      </svg>
    ),
    route: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="6" cy="19" r="3" />
        <path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" />
        <circle cx="18" cy="5" r="3" />
      </svg>
    ),
    repeat: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m17 2 4 4-4 4" />
        <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
        <path d="m7 22-4-4 4-4" />
        <path d="M21 13v1a4 4 0 0 1-4 4H3" />
      </svg>
    ),
    timer: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="10" x2="14" y1="2" y2="2" />
        <line x1="12" x2="15" y1="14" y2="11" />
        <circle cx="12" cy="14" r="8" />
      </svg>
    ),
    square: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none">
        <rect width="14" height="14" x="5" y="5" rx="2" />
      </svg>
    ),
    'refresh-cw': (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
        <path d="M21 3v5h-5" />
        <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
        <path d="M8 16H3v5" />
      </svg>
    ),
    scale: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
        <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
        <path d="M7 21h10" />
        <path d="M12 3v18" />
        <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
      </svg>
    ),
    calculator: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="16" height="20" x="4" y="2" rx="2" />
        <line x1="8" x2="16" y1="6" y2="6" />
        <line x1="16" x2="16" y1="14" y2="18" />
        <path d="M16 10h.01" />
        <path d="M12 10h.01" />
        <path d="M8 10h.01" />
        <path d="M12 14h.01" />
        <path d="M8 14h.01" />
        <path d="M12 18h.01" />
        <path d="M8 18h.01" />
      </svg>
    ),
    regex: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 3v10" />
        <path d="m12.67 5.5 8.66 5" />
        <path d="m12.67 10.5 8.66-5" />
        <path d="M9 17a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-2z" />
      </svg>
    ),
    lock: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
    archive: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="20" height="5" x="2" y="3" rx="1" />
        <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
        <path d="M10 12h4" />
      </svg>
    ),
    'file-code': (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
        <path d="M14 2v4a2 2 0 0 0 2 2h4" />
        <path d="m10 13-2 2 2 2" />
        <path d="m14 17 2-2-2-2" />
      </svg>
    ),
    'qr-code': (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="5" height="5" x="3" y="3" rx="1" />
        <rect width="5" height="5" x="16" y="3" rx="1" />
        <rect width="5" height="5" x="3" y="16" rx="1" />
        <path d="M21 16h-3a2 2 0 0 0-2 2v3" />
        <path d="M21 21v.01" />
        <path d="M12 7v3a2 2 0 0 1-2 2H7" />
        <path d="M3 12h.01" />
        <path d="M12 3h.01" />
        <path d="M12 16v.01" />
        <path d="M16 12h1" />
        <path d="M21 12v.01" />
        <path d="M12 21v-1" />
      </svg>
    ),
    image: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
        <circle cx="9" cy="9" r="2" />
        <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
      </svg>
    ),
    search: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
    ),
    box: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
      </svg>
    ),
    'file-text': (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" x2="8" y1="13" y2="13" />
        <line x1="16" x2="8" y1="17" y2="17" />
        <line x1="10" x2="8" y1="9" y2="9" />
      </svg>
    ),
    type: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="4 7 4 4 20 4 20 7" />
        <line x1="9" x2="15" y1="20" y2="20" />
        <line x1="12" x2="12" y1="4" y2="20" />
      </svg>
    ),
    'alert-triangle': (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
        <line x1="12" x2="12" y1="9" y2="13" />
        <line x1="12" x2="12.01" y1="17" y2="17" />
      </svg>
    ),
    users: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
    'check-square': (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="9 11 12 14 22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  };

  // Embedded Brand Icons (for fallback when CDN fails)
  icons['brand-slack'] = (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none">
      <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.52-2.521A2.528 2.528 0 0 1 8.834 0a2.527 2.527 0 0 1 2.521 2.522v2.52h-2.521zM8.834 6.313a2.527 2.527 0 0 1 2.521 2.521 2.527 2.527 0 0 1 2.521-2.521h6.313A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-6.313v-2.521zM18.958 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.527 2.527 0 0 1-2.522 2.521h-2.52v-2.521zM17.687 8.834a2.527 2.527 0 0 1-2.521 2.521 2.527 2.527 0 0 1-2.521-2.521V2.521A2.528 2.528 0 0 1 15.166 0a2.528 2.528 0 0 1 2.521 2.521v6.313z" />
    </svg>
  );

  icons['brand-linkedin'] = (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );

  icons['brand-teams'] = (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none">
      <path d="M17.44 14.61c.42.34.87.62 1.34.84.47.21.96.39 1.46.53.51.13 1.02.22 1.54.27v-8.5c-.52.05-1.03.14-1.54.27-.5.14-.99.32-1.46.53-.47.22-.92.5-1.34.84l-2.04-4.8 1.1-1.06c.4-.38.85-.71 1.33-.98.48-.27.99-.48 1.51-.62.53-.14 1.07-.22 1.62-.24V0H24v24h-4.66v-1.15c-.55-.02-1.09-.1-1.62-.24-.52-.14-1.03-.35-1.51-.62-.48-.27-.93-.6-1.33-.98l-1.1-1.06 2.04-4.78.62.54zM9.42 8.76l5.77-2.73.57 1.35-5.77 2.73 1.83 4.31 5.76-2.72.58 1.35-5.77 2.72L14.7 24H4.14V0h10.56l-5.28 8.76z" />
    </svg>
  );

  icons['brand-sendgrid'] = (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none">
      <path d="M9.7 19.3h4.6v4.7H9.7zm9.3 0h4.6v4.7H19zm-9.3-.3h4.6V14.4H9.7zm4.8 0h4.6V14.4H14.5zm4.8-4.9h4.6V9.7H19.3zm4.5 .3H19.3v4.6h4.5zm-9.3-.3h4.6V9.7H14.5zm-9.6 5.2h4.6V14.4H4.9zm4.8 0h4.6v4.7H9.7z" />
    </svg>
  );

  icons['brand-aws-s3'] = (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none">
      <path d="M6.3 8.7h11.4v6.6H6.3V8.7zm.9 3.6h9.6l-3.3-4.2-3 3.6-1.2-1.5-2.1 2.1z M5 2v20h14V2H5zm12 18H7V4h10v16z" />
    </svg>
  );

  icons['brand-youtube'] = (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color} stroke="none">
      <path d="M8.051 1.999h.089c.822.003 4.987.033 6.11.335a2.01 2.01 0 0 1 1.415 1.42c.101.38.172.883.22 1.402l.01.104.022.26.008.104c.065.914.073 1.77.074 1.957v.075c-.001.194-.01 1.108-.082 2.06l-.008.105-.009.104c-.05.572-.124 1.14-.235 1.558a2.01 2.01 0 0 1-1.415 1.42c-1.16.312-5.569.334-6.18.335h-.142c-.309 0-1.587-.006-2.927-.052l-.17-.006-.087-.004-.171-.007-.171-.007c-1.11-.049-2.167-.128-2.654-.26a2.01 2.01 0 0 1-1.415-1.419c-.111-.417-.185-.986-.235-1.558L.09 9.82l-.008-.104A31 31 0 0 1 0 7.68v-.123c.002-.215.01-.958.064-1.778l.007-.103.003-.052.008-.104.022-.26.01-.104c.048-.519.119-1.023.22-1.402a2.01 2.01 0 0 1 1.415-1.42c.487-.13 1.544-.21 2.654-.26l.17-.007.172-.006.086-.003.171-.007A100 100 0 0 1 7.858 2zM6.4 5.209v4.818l4.157-2.408z" />
    </svg>
  );

  if (type === 'youtube') {
    return icons['brand-youtube'];
  }

  return icons[resolvedConfig.icon] || icons.box;
};

/**
 * NodeIcon - Main component to get icon for any node type
 */
export const NodeIcon = ({ type, size = 24, className = '', FallbackIcon = null }) => {
  // Check if it's a brand icon first
  if (BRAND_ICONS[type]) {
    return <BrandIcon brand={type} size={size} className={className} FallbackIcon={FallbackIcon} />;
  }

  // Fall back to generic icon
  return <GenericIcon type={type} size={size} className={className} FallbackIcon={FallbackIcon} />;
};

/**
 * Get icon URL for a brand (useful for img src)
 */
export const getBrandIconUrl = (brand) => {
  const config = BRAND_ICONS[brand];
  if (!config) return null;
  return `${SIMPLE_ICONS_CDN}/${config.slug}/${config.color}`;
};

/**
 * Get all available brand icons
 */
export const getAvailableBrands = () => Object.keys(BRAND_ICONS);

/**
 * Get all available generic icons
 */
export const getAvailableGenericIcons = () => Object.keys(GENERIC_ICONS);

// Legacy exports for backward compatibility
export const NODE_LOGOS = { ...BRAND_ICONS, ...GENERIC_ICONS };

export const getNodeLogo = (nodeType, size = 24, FallbackIcon = null) => {
  return <NodeIcon type={nodeType} size={size} FallbackIcon={FallbackIcon} />;
};

export default NodeIcon;
