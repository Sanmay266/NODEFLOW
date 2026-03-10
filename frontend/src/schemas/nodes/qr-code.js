/**
 * QR Code Node Schema
 * Full QR code generation and reading with batch support, logos, and styling
 */

import { COMMON_FIELDS } from '../common-fields.js';

const qrCodeSchema = {
  type: 'qr-code',
  category: 'processors',
  name: 'QR Code',
  description: 'QR codes: generate, read, batch, logos, styling, data types',
  icon: '📱',
  color: '#1D1D1D',
  hasErrorPort: true,
  credentialType: null,
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Operation
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'generate', label: 'Generate QR Code' },
        { value: 'generateBatch', label: 'Generate Batch' },
        { value: 'read', label: 'Read QR Code' },
        { value: 'readBatch', label: 'Read Multiple QR Codes' },
        { value: 'generateVCard', label: 'Generate vCard QR' },
        { value: 'generateWifi', label: 'Generate WiFi QR' },
        { value: 'generateEvent', label: 'Generate Calendar Event QR' },
        { value: 'generateSMS', label: 'Generate SMS QR' },
        { value: 'generateEmail', label: 'Generate Email QR' },
        { value: 'generateGeo', label: 'Generate Location QR' },
        { value: 'generatePhone', label: 'Generate Phone QR' }
      ],
      default: 'generate',
      group: 'operation'
    },
    
    // Content
    content: {
      type: 'textarea',
      label: 'Content',
      placeholder: 'https://example.com or any text',
      description: 'Text, URL, or data to encode',
      showIf: { operation: 'generate' },
      group: 'content'
    },
    
    batchContents: {
      type: 'code',
      label: 'Batch Contents (JSON)',
      language: 'json',
      placeholder: '["https://example1.com", "https://example2.com"]',
      description: 'Array of contents to generate QR codes for',
      showIf: { operation: 'generateBatch' },
      group: 'content'
    },
    
    // vCard Fields
    vcardName: {
      type: 'string',
      label: 'Full Name',
      placeholder: 'John Doe',
      showIf: { operation: 'generateVCard' },
      group: 'vcard'
    },
    
    vcardOrg: {
      type: 'string',
      label: 'Organization',
      placeholder: 'Company Inc.',
      showIf: { operation: 'generateVCard' },
      group: 'vcard'
    },
    
    vcardTitle: {
      type: 'string',
      label: 'Job Title',
      placeholder: 'Software Engineer',
      showIf: { operation: 'generateVCard' },
      group: 'vcard'
    },
    
    vcardPhone: {
      type: 'string',
      label: 'Phone',
      placeholder: '+1234567890',
      showIf: { operation: 'generateVCard' },
      group: 'vcard'
    },
    
    vcardEmail: {
      type: 'string',
      label: 'Email',
      placeholder: 'john@example.com',
      showIf: { operation: 'generateVCard' },
      group: 'vcard'
    },
    
    vcardWebsite: {
      type: 'string',
      label: 'Website',
      placeholder: 'https://example.com',
      showIf: { operation: 'generateVCard' },
      group: 'vcard'
    },
    
    vcardAddress: {
      type: 'textarea',
      label: 'Address',
      placeholder: '123 Main St, City, Country',
      showIf: { operation: 'generateVCard' },
      group: 'vcard'
    },
    
    // WiFi Fields
    wifiSsid: {
      type: 'string',
      label: 'Network Name (SSID)',
      placeholder: 'MyWiFiNetwork',
      showIf: { operation: 'generateWifi' },
      group: 'wifi'
    },
    
    wifiPassword: {
      type: 'password',
      label: 'Password',
      placeholder: 'WiFi password',
      showIf: { operation: 'generateWifi' },
      group: 'wifi'
    },
    
    wifiEncryption: {
      type: 'select',
      label: 'Encryption',
      options: [
        { value: 'WPA', label: 'WPA/WPA2' },
        { value: 'WEP', label: 'WEP' },
        { value: 'nopass', label: 'None (Open)' }
      ],
      default: 'WPA',
      showIf: { operation: 'generateWifi' },
      group: 'wifi'
    },
    
    wifiHidden: {
      type: 'toggle',
      label: 'Hidden Network',
      default: false,
      showIf: { operation: 'generateWifi' },
      group: 'wifi'
    },
    
    // Event Fields
    eventTitle: {
      type: 'string',
      label: 'Event Title',
      placeholder: 'Team Meeting',
      showIf: { operation: 'generateEvent' },
      group: 'event'
    },
    
    eventLocation: {
      type: 'string',
      label: 'Location',
      placeholder: 'Conference Room A',
      showIf: { operation: 'generateEvent' },
      group: 'event'
    },
    
    eventStart: {
      type: 'string',
      label: 'Start Date/Time',
      placeholder: '2024-12-25T10:00:00',
      description: 'ISO 8601 format',
      showIf: { operation: 'generateEvent' },
      group: 'event'
    },
    
    eventEnd: {
      type: 'string',
      label: 'End Date/Time',
      placeholder: '2024-12-25T11:00:00',
      showIf: { operation: 'generateEvent' },
      group: 'event'
    },
    
    eventDescription: {
      type: 'textarea',
      label: 'Description',
      showIf: { operation: 'generateEvent' },
      group: 'event'
    },
    
    // SMS Fields
    smsPhone: {
      type: 'string',
      label: 'Phone Number',
      placeholder: '+1234567890',
      showIf: { operation: 'generateSMS' },
      group: 'sms'
    },
    
    smsMessage: {
      type: 'textarea',
      label: 'Message',
      placeholder: 'Pre-filled message',
      showIf: { operation: 'generateSMS' },
      group: 'sms'
    },
    
    // Email Fields
    emailTo: {
      type: 'string',
      label: 'To',
      placeholder: 'recipient@example.com',
      showIf: { operation: 'generateEmail' },
      group: 'email'
    },
    
    emailSubject: {
      type: 'string',
      label: 'Subject',
      placeholder: 'Email subject',
      showIf: { operation: 'generateEmail' },
      group: 'email'
    },
    
    emailBody: {
      type: 'textarea',
      label: 'Body',
      placeholder: 'Email body text',
      showIf: { operation: 'generateEmail' },
      group: 'email'
    },
    
    // Geo Fields
    geoLatitude: {
      type: 'number',
      label: 'Latitude',
      placeholder: '40.7128',
      showIf: { operation: 'generateGeo' },
      group: 'geo'
    },
    
    geoLongitude: {
      type: 'number',
      label: 'Longitude',
      placeholder: '-74.0060',
      showIf: { operation: 'generateGeo' },
      group: 'geo'
    },
    
    geoQuery: {
      type: 'string',
      label: 'Location Query',
      placeholder: 'New York, NY',
      description: 'Alternative to lat/long',
      showIf: { operation: 'generateGeo' },
      group: 'geo'
    },
    
    // Phone Fields
    phoneNumber: {
      type: 'string',
      label: 'Phone Number',
      placeholder: '+1234567890',
      showIf: { operation: 'generatePhone' },
      group: 'phone'
    },
    
    // Size & Dimensions
    size: {
      type: 'number',
      label: 'Size (px)',
      default: 256,
      min: 64,
      max: 2048,
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'appearance'
    },
    
    margin: {
      type: 'number',
      label: 'Margin (modules)',
      default: 4,
      min: 0,
      max: 20,
      description: 'Quiet zone around QR code',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'appearance'
    },
    
    // Colors
    darkColor: {
      type: 'string',
      label: 'Dark Color',
      default: '#000000',
      placeholder: '#000000',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'appearance'
    },
    
    lightColor: {
      type: 'string',
      label: 'Light Color',
      default: '#ffffff',
      placeholder: '#ffffff',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'appearance'
    },
    
    // Logo/Image Embedding
    logoImage: {
      type: 'string',
      label: 'Logo Image',
      placeholder: 'Base64 or URL of logo',
      description: 'Logo to embed in center of QR code',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'logo'
    },
    
    logoSize: {
      type: 'number',
      label: 'Logo Size (%)',
      default: 20,
      min: 5,
      max: 40,
      description: 'Logo size as percentage of QR code',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'logo'
    },
    
    logoMargin: {
      type: 'number',
      label: 'Logo Margin (px)',
      default: 5,
      min: 0,
      max: 20,
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'logo'
    },
    
    logoBackgroundColor: {
      type: 'string',
      label: 'Logo Background',
      default: '#ffffff',
      placeholder: '#ffffff or transparent',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'logo'
    },
    
    // Styling
    dotStyle: {
      type: 'select',
      label: 'Dot Style',
      options: [
        { value: 'square', label: 'Square' },
        { value: 'rounded', label: 'Rounded' },
        { value: 'dots', label: 'Dots (Circle)' },
        { value: 'classy', label: 'Classy' },
        { value: 'classy-rounded', label: 'Classy Rounded' },
        { value: 'extra-rounded', label: 'Extra Rounded' }
      ],
      default: 'square',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'style'
    },
    
    cornerSquareStyle: {
      type: 'select',
      label: 'Corner Square Style',
      options: [
        { value: 'square', label: 'Square' },
        { value: 'dot', label: 'Dot' },
        { value: 'extra-rounded', label: 'Extra Rounded' }
      ],
      default: 'square',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'style'
    },
    
    cornerDotStyle: {
      type: 'select',
      label: 'Corner Dot Style',
      options: [
        { value: 'square', label: 'Square' },
        { value: 'dot', label: 'Dot' }
      ],
      default: 'square',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'style'
    },
    
    // Gradient
    useGradient: {
      type: 'toggle',
      label: 'Use Gradient',
      default: false,
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'gradient'
    },
    
    gradientType: {
      type: 'select',
      label: 'Gradient Type',
      options: [
        { value: 'linear', label: 'Linear' },
        { value: 'radial', label: 'Radial' }
      ],
      default: 'linear',
      showIf: { useGradient: true },
      group: 'gradient'
    },
    
    gradientColor1: {
      type: 'string',
      label: 'Gradient Color 1',
      default: '#000000',
      showIf: { useGradient: true },
      group: 'gradient'
    },
    
    gradientColor2: {
      type: 'string',
      label: 'Gradient Color 2',
      default: '#4F46E5',
      showIf: { useGradient: true },
      group: 'gradient'
    },
    
    gradientRotation: {
      type: 'number',
      label: 'Gradient Rotation',
      default: 0,
      min: 0,
      max: 360,
      description: 'Rotation in degrees (linear only)',
      showIf: { useGradient: true, gradientType: 'linear' },
      group: 'gradient'
    },
    
    // Error Correction
    errorCorrectionLevel: {
      type: 'select',
      label: 'Error Correction',
      options: [
        { value: 'L', label: 'Low (7%) - Smallest' },
        { value: 'M', label: 'Medium (15%) - Default' },
        { value: 'Q', label: 'Quartile (25%) - Better' },
        { value: 'H', label: 'High (30%) - Best for logos' }
      ],
      default: 'M',
      description: 'Higher = more redundancy, better for logos',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'options'
    },
    
    // Output Format
    format: {
      type: 'select',
      label: 'Output Format',
      options: [
        { value: 'png', label: 'PNG (base64)' },
        { value: 'svg', label: 'SVG' },
        { value: 'jpeg', label: 'JPEG (base64)' },
        { value: 'webp', label: 'WebP (base64)' },
        { value: 'dataUrl', label: 'Data URL' }
      ],
      default: 'png',
      showIf: { operation: ['generate', 'generateBatch', 'generateVCard', 'generateWifi', 'generateEvent', 'generateSMS', 'generateEmail', 'generateGeo', 'generatePhone'] },
      group: 'output'
    },
    
    // Read Options
    inputField: {
      type: 'string',
      label: 'Input Field',
      default: 'image',
      description: 'Field containing image to read',
      showIf: { operation: ['read', 'readBatch'] },
      group: 'read'
    },
    
    batchInputField: {
      type: 'string',
      label: 'Batch Input Field',
      default: 'images',
      description: 'Field containing array of images',
      showIf: { operation: 'readBatch' },
      group: 'read'
    },
    
    tryHarder: {
      type: 'toggle',
      label: 'Try Harder',
      default: false,
      description: 'Spend more time trying to find QR code',
      showIf: { operation: ['read', 'readBatch'] },
      group: 'read'
    },
    
    // Output
    outputField: {
      type: 'string',
      label: 'Output Field',
      default: 'qrcode',
      group: 'output'
    },
    
    includeRawData: {
      type: 'toggle',
      label: 'Include Raw Data',
      default: false,
      description: 'Include raw bytes in output',
      showIf: { operation: ['read', 'readBatch'] },
      group: 'output'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout
  },
  
  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'content', label: 'Content', defaultOpen: true },
    { id: 'vcard', label: 'vCard', defaultOpen: true },
    { id: 'wifi', label: 'WiFi', defaultOpen: true },
    { id: 'event', label: 'Event', defaultOpen: true },
    { id: 'sms', label: 'SMS', defaultOpen: true },
    { id: 'email', label: 'Email', defaultOpen: true },
    { id: 'geo', label: 'Location', defaultOpen: true },
    { id: 'phone', label: 'Phone', defaultOpen: true },
    { id: 'appearance', label: 'Appearance', defaultOpen: true },
    { id: 'logo', label: 'Logo', defaultOpen: false },
    { id: 'style', label: 'Style', defaultOpen: false },
    { id: 'gradient', label: 'Gradient', defaultOpen: false },
    { id: 'options', label: 'Options', defaultOpen: false },
    { id: 'read', label: 'Read Options', defaultOpen: true },
    { id: 'output', label: 'Output', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Generate URL QR Code',
      config: {
        operation: 'generate',
        content: 'https://example.com',
        size: 256,
        format: 'png'
      }
    },
    {
      name: 'WiFi QR Code',
      config: {
        operation: 'generateWifi',
        wifiSsid: 'MyNetwork',
        wifiPassword: 'password123',
        wifiEncryption: 'WPA',
        size: 300
      }
    },
    {
      name: 'vCard QR Code',
      config: {
        operation: 'generateVCard',
        vcardName: 'John Doe',
        vcardOrg: 'Company Inc.',
        vcardPhone: '+1234567890',
        vcardEmail: 'john@example.com',
        size: 300,
        errorCorrectionLevel: 'H'
      }
    },
    {
      name: 'Styled QR with Logo',
      config: {
        operation: 'generate',
        content: 'https://example.com',
        size: 400,
        dotStyle: 'rounded',
        cornerSquareStyle: 'extra-rounded',
        darkColor: '#4F46E5',
        errorCorrectionLevel: 'H'
      }
    }
  ]
};

export default qrCodeSchema;
