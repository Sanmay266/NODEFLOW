/**
 * Edit Image Node Schema
 * Full image manipulation: resize, crop, rotate, filters, text, watermarks, metadata
 */

import { COMMON_FIELDS } from '../common-fields.js';

const editImageSchema = {
  type: 'edit-image',
  category: 'processors',
  name: 'Edit Image',
  description: 'Image editing: resize, crop, rotate, filters, text overlay, watermarks',
  icon: '🖼️',
  color: '#EC4899',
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
        { value: 'resize', label: 'Resize' },
        { value: 'crop', label: 'Crop' },
        { value: 'rotate', label: 'Rotate' },
        { value: 'flip', label: 'Flip/Mirror' },
        { value: 'filter', label: 'Apply Filter' },
        { value: 'adjust', label: 'Adjust Colors' },
        { value: 'blur', label: 'Blur' },
        { value: 'sharpen', label: 'Sharpen' },
        { value: 'text', label: 'Add Text' },
        { value: 'watermark', label: 'Add Watermark' },
        { value: 'overlay', label: 'Overlay Image' },
        { value: 'border', label: 'Add Border' },
        { value: 'roundCorners', label: 'Round Corners' },
        { value: 'convert', label: 'Convert Format' },
        { value: 'compress', label: 'Compress' },
        { value: 'metadata', label: 'Read/Write Metadata' },
        { value: 'composite', label: 'Multiple Operations' },
        { value: 'thumbnail', label: 'Generate Thumbnail' },
        { value: 'trim', label: 'Trim/Auto-crop' },
        { value: 'tint', label: 'Tint Color' }
      ],
      default: 'resize',
      group: 'operation'
    },
    
    // Input/Output
    inputField: {
      type: 'string',
      label: 'Input Field',
      default: 'image',
      description: 'Field containing base64 image data or URL',
      group: 'io'
    },
    
    outputField: {
      type: 'string',
      label: 'Output Field',
      default: 'image',
      description: 'Field name for processed image',
      group: 'io'
    },
    
    inputType: {
      type: 'select',
      label: 'Input Type',
      options: [
        { value: 'base64', label: 'Base64 String' },
        { value: 'url', label: 'URL' },
        { value: 'buffer', label: 'Buffer' }
      ],
      default: 'base64',
      group: 'io'
    },
    
    // Resize Options
    width: {
      type: 'number',
      label: 'Width (px)',
      placeholder: '800',
      description: 'Target width in pixels',
      showIf: { operation: ['resize', 'thumbnail', 'composite'] },
      group: 'resize'
    },
    
    height: {
      type: 'number',
      label: 'Height (px)',
      placeholder: '600',
      description: 'Target height in pixels',
      showIf: { operation: ['resize', 'thumbnail', 'composite'] },
      group: 'resize'
    },
    
    fit: {
      type: 'select',
      label: 'Fit Mode',
      options: [
        { value: 'cover', label: 'Cover (crop to fit)' },
        { value: 'contain', label: 'Contain (fit inside)' },
        { value: 'fill', label: 'Fill (stretch)' },
        { value: 'inside', label: 'Inside (preserve aspect, max size)' },
        { value: 'outside', label: 'Outside (preserve aspect, min size)' }
      ],
      default: 'cover',
      showIf: { operation: ['resize', 'thumbnail', 'composite'] },
      group: 'resize'
    },
    
    position: {
      type: 'select',
      label: 'Position',
      options: [
        { value: 'center', label: 'Center' },
        { value: 'top', label: 'Top' },
        { value: 'bottom', label: 'Bottom' },
        { value: 'left', label: 'Left' },
        { value: 'right', label: 'Right' },
        { value: 'top-left', label: 'Top Left' },
        { value: 'top-right', label: 'Top Right' },
        { value: 'bottom-left', label: 'Bottom Left' },
        { value: 'bottom-right', label: 'Bottom Right' },
        { value: 'entropy', label: 'Entropy (smart crop)' },
        { value: 'attention', label: 'Attention (focus on subject)' }
      ],
      default: 'center',
      showIf: { operation: ['resize', 'thumbnail', 'crop'] },
      group: 'resize'
    },
    
    background: {
      type: 'string',
      label: 'Background Color',
      placeholder: '#ffffff or transparent',
      default: '#ffffff',
      description: 'Background color for contain/inside modes',
      showIf: { operation: ['resize', 'rotate', 'border', 'composite'] },
      group: 'resize'
    },
    
    withoutEnlargement: {
      type: 'toggle',
      label: 'Without Enlargement',
      default: true,
      description: 'Do not enlarge if smaller than target',
      showIf: { operation: ['resize', 'thumbnail'] },
      group: 'resize'
    },
    
    // Crop Options
    cropX: {
      type: 'number',
      label: 'X (left)',
      default: 0,
      showIf: { operation: 'crop' },
      group: 'crop'
    },
    
    cropY: {
      type: 'number',
      label: 'Y (top)',
      default: 0,
      showIf: { operation: 'crop' },
      group: 'crop'
    },
    
    cropWidth: {
      type: 'number',
      label: 'Width',
      placeholder: 'Full width',
      showIf: { operation: 'crop' },
      group: 'crop'
    },
    
    cropHeight: {
      type: 'number',
      label: 'Height',
      placeholder: 'Full height',
      showIf: { operation: 'crop' },
      group: 'crop'
    },
    
    // Rotate Options
    rotation: {
      type: 'number',
      label: 'Rotation (degrees)',
      default: 0,
      description: 'Rotation angle (positive = clockwise)',
      showIf: { operation: ['rotate', 'composite'] },
      group: 'rotate'
    },
    
    // Flip Options
    flipHorizontal: {
      type: 'toggle',
      label: 'Flip Horizontal',
      default: false,
      showIf: { operation: ['flip', 'composite'] },
      group: 'flip'
    },
    
    flipVertical: {
      type: 'toggle',
      label: 'Flip Vertical',
      default: false,
      showIf: { operation: ['flip', 'composite'] },
      group: 'flip'
    },
    
    // Filter Options
    filterType: {
      type: 'select',
      label: 'Filter',
      options: [
        { value: 'grayscale', label: 'Grayscale' },
        { value: 'sepia', label: 'Sepia' },
        { value: 'negative', label: 'Negative/Invert' },
        { value: 'vintage', label: 'Vintage' },
        { value: 'polaroid', label: 'Polaroid' },
        { value: 'kodachrome', label: 'Kodachrome' },
        { value: 'technicolor', label: 'Technicolor' },
        { value: 'brownie', label: 'Brownie' },
        { value: 'blackwhite', label: 'Black & White' },
        { value: 'normalize', label: 'Normalize/Auto-levels' },
        { value: 'clahe', label: 'CLAHE (Contrast Enhancement)' }
      ],
      default: 'grayscale',
      showIf: { operation: 'filter' },
      group: 'filter'
    },
    
    // Color Adjustment Options
    brightness: {
      type: 'number',
      label: 'Brightness',
      default: 1,
      min: 0,
      max: 3,
      description: '0 = black, 1 = original, 2 = double',
      showIf: { operation: ['adjust', 'composite'] },
      group: 'adjust'
    },
    
    saturation: {
      type: 'number',
      label: 'Saturation',
      default: 1,
      min: 0,
      max: 3,
      description: '0 = grayscale, 1 = original',
      showIf: { operation: ['adjust', 'composite'] },
      group: 'adjust'
    },
    
    contrast: {
      type: 'number',
      label: 'Contrast',
      default: 1,
      min: 0,
      max: 3,
      description: '1 = original',
      showIf: { operation: ['adjust', 'composite'] },
      group: 'adjust'
    },
    
    hue: {
      type: 'number',
      label: 'Hue Rotation',
      default: 0,
      min: -180,
      max: 180,
      description: 'Degrees to rotate hue',
      showIf: { operation: ['adjust', 'composite'] },
      group: 'adjust'
    },
    
    gamma: {
      type: 'number',
      label: 'Gamma',
      default: 1,
      min: 0.1,
      max: 3,
      description: 'Gamma correction',
      showIf: { operation: ['adjust', 'composite'] },
      group: 'adjust'
    },
    
    // Blur Options
    blurRadius: {
      type: 'number',
      label: 'Blur Radius',
      default: 5,
      min: 0.3,
      max: 100,
      description: 'Blur sigma (0.3-100)',
      showIf: { operation: ['blur', 'composite'] },
      group: 'blur'
    },
    
    // Sharpen Options
    sharpenSigma: {
      type: 'number',
      label: 'Sharpen Sigma',
      default: 1,
      min: 0.5,
      max: 10,
      showIf: { operation: ['sharpen', 'composite'] },
      group: 'sharpen'
    },
    
    sharpenFlat: {
      type: 'number',
      label: 'Flat Areas',
      default: 1,
      min: 0,
      max: 10,
      description: 'Sharpening for flat areas',
      showIf: { operation: 'sharpen' },
      group: 'sharpen'
    },
    
    sharpenJagged: {
      type: 'number',
      label: 'Jagged Areas',
      default: 2,
      min: 0,
      max: 10,
      description: 'Sharpening for jagged areas',
      showIf: { operation: 'sharpen' },
      group: 'sharpen'
    },
    
    // Text Options
    text: {
      type: 'textarea',
      label: 'Text',
      placeholder: 'Your text here',
      showIf: { operation: ['text', 'watermark'] },
      group: 'text'
    },
    
    fontFamily: {
      type: 'select',
      label: 'Font Family',
      options: [
        { value: 'Arial', label: 'Arial' },
        { value: 'Helvetica', label: 'Helvetica' },
        { value: 'Times New Roman', label: 'Times New Roman' },
        { value: 'Georgia', label: 'Georgia' },
        { value: 'Verdana', label: 'Verdana' },
        { value: 'Courier New', label: 'Courier New' },
        { value: 'Impact', label: 'Impact' },
        { value: 'Comic Sans MS', label: 'Comic Sans MS' }
      ],
      default: 'Arial',
      showIf: { operation: ['text', 'watermark'] },
      group: 'text'
    },
    
    fontSize: {
      type: 'number',
      label: 'Font Size',
      default: 24,
      min: 8,
      max: 500,
      showIf: { operation: ['text', 'watermark'] },
      group: 'text'
    },
    
    fontColor: {
      type: 'string',
      label: 'Font Color',
      default: '#000000',
      placeholder: '#000000',
      showIf: { operation: ['text', 'watermark'] },
      group: 'text'
    },
    
    fontWeight: {
      type: 'select',
      label: 'Font Weight',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'bold', label: 'Bold' }
      ],
      default: 'normal',
      showIf: { operation: ['text', 'watermark'] },
      group: 'text'
    },
    
    textAlign: {
      type: 'select',
      label: 'Text Align',
      options: [
        { value: 'left', label: 'Left' },
        { value: 'center', label: 'Center' },
        { value: 'right', label: 'Right' }
      ],
      default: 'center',
      showIf: { operation: ['text', 'watermark'] },
      group: 'text'
    },
    
    textX: {
      type: 'number',
      label: 'X Position',
      default: 0,
      description: 'Horizontal position (px or %)',
      showIf: { operation: 'text' },
      group: 'text'
    },
    
    textY: {
      type: 'number',
      label: 'Y Position',
      default: 0,
      description: 'Vertical position (px or %)',
      showIf: { operation: 'text' },
      group: 'text'
    },
    
    textBackground: {
      type: 'string',
      label: 'Text Background',
      placeholder: 'transparent or #ffffff',
      showIf: { operation: 'text' },
      group: 'text'
    },
    
    textPadding: {
      type: 'number',
      label: 'Text Padding',
      default: 0,
      showIf: { operation: 'text' },
      group: 'text'
    },
    
    // Watermark Options
    watermarkPosition: {
      type: 'select',
      label: 'Watermark Position',
      options: [
        { value: 'center', label: 'Center' },
        { value: 'top-left', label: 'Top Left' },
        { value: 'top-right', label: 'Top Right' },
        { value: 'bottom-left', label: 'Bottom Left' },
        { value: 'bottom-right', label: 'Bottom Right' },
        { value: 'tile', label: 'Tile (Repeat)' }
      ],
      default: 'bottom-right',
      showIf: { operation: 'watermark' },
      group: 'watermark'
    },
    
    watermarkOpacity: {
      type: 'number',
      label: 'Opacity',
      default: 0.5,
      min: 0,
      max: 1,
      description: '0 = transparent, 1 = opaque',
      showIf: { operation: ['watermark', 'overlay'] },
      group: 'watermark'
    },
    
    watermarkMargin: {
      type: 'number',
      label: 'Margin (px)',
      default: 10,
      showIf: { operation: 'watermark' },
      group: 'watermark'
    },
    
    // Overlay Options
    overlayImage: {
      type: 'string',
      label: 'Overlay Image',
      placeholder: 'Base64 or URL of overlay image',
      showIf: { operation: 'overlay' },
      group: 'overlay'
    },
    
    overlayX: {
      type: 'number',
      label: 'X Position',
      default: 0,
      showIf: { operation: 'overlay' },
      group: 'overlay'
    },
    
    overlayY: {
      type: 'number',
      label: 'Y Position',
      default: 0,
      showIf: { operation: 'overlay' },
      group: 'overlay'
    },
    
    overlayBlend: {
      type: 'select',
      label: 'Blend Mode',
      options: [
        { value: 'over', label: 'Over (Normal)' },
        { value: 'multiply', label: 'Multiply' },
        { value: 'screen', label: 'Screen' },
        { value: 'overlay', label: 'Overlay' },
        { value: 'darken', label: 'Darken' },
        { value: 'lighten', label: 'Lighten' },
        { value: 'color-dodge', label: 'Color Dodge' },
        { value: 'color-burn', label: 'Color Burn' },
        { value: 'hard-light', label: 'Hard Light' },
        { value: 'soft-light', label: 'Soft Light' },
        { value: 'difference', label: 'Difference' },
        { value: 'exclusion', label: 'Exclusion' }
      ],
      default: 'over',
      showIf: { operation: 'overlay' },
      group: 'overlay'
    },
    
    // Border Options
    borderWidth: {
      type: 'number',
      label: 'Border Width',
      default: 10,
      min: 1,
      showIf: { operation: 'border' },
      group: 'border'
    },
    
    borderColor: {
      type: 'string',
      label: 'Border Color',
      default: '#000000',
      showIf: { operation: 'border' },
      group: 'border'
    },
    
    // Round Corners
    cornerRadius: {
      type: 'number',
      label: 'Corner Radius',
      default: 20,
      min: 1,
      showIf: { operation: 'roundCorners' },
      group: 'corners'
    },
    
    // Tint
    tintColor: {
      type: 'string',
      label: 'Tint Color',
      default: '#ff0000',
      placeholder: '#ff0000',
      showIf: { operation: 'tint' },
      group: 'tint'
    },
    
    // Trim Options
    trimThreshold: {
      type: 'number',
      label: 'Trim Threshold',
      default: 10,
      min: 0,
      max: 255,
      description: 'Color difference threshold for trimming',
      showIf: { operation: 'trim' },
      group: 'trim'
    },
    
    // Output Format
    format: {
      type: 'select',
      label: 'Output Format',
      options: [
        { value: 'jpeg', label: 'JPEG' },
        { value: 'png', label: 'PNG' },
        { value: 'webp', label: 'WebP' },
        { value: 'avif', label: 'AVIF' },
        { value: 'gif', label: 'GIF' },
        { value: 'tiff', label: 'TIFF' },
        { value: 'heif', label: 'HEIF' }
      ],
      default: 'jpeg',
      group: 'output'
    },
    
    quality: {
      type: 'number',
      label: 'Quality',
      default: 80,
      min: 1,
      max: 100,
      description: 'Output quality (1-100)',
      group: 'output'
    },
    
    progressive: {
      type: 'toggle',
      label: 'Progressive',
      default: false,
      description: 'Progressive/interlaced output',
      showIf: { format: ['jpeg', 'png'] },
      group: 'output'
    },
    
    lossless: {
      type: 'toggle',
      label: 'Lossless',
      default: false,
      description: 'Lossless compression',
      showIf: { format: ['webp', 'avif'] },
      group: 'output'
    },
    
    // Metadata Options
    metadataOperation: {
      type: 'select',
      label: 'Metadata Operation',
      options: [
        { value: 'read', label: 'Read Metadata' },
        { value: 'strip', label: 'Strip All Metadata' },
        { value: 'preserve', label: 'Preserve Metadata' },
        { value: 'write', label: 'Write Metadata' }
      ],
      default: 'strip',
      showIf: { operation: 'metadata' },
      group: 'metadata'
    },
    
    exifData: {
      type: 'code',
      label: 'EXIF Data (JSON)',
      language: 'json',
      placeholder: '{"Copyright": "Your Name", "Artist": "Photographer"}',
      showIf: { operation: 'metadata', metadataOperation: 'write' },
      group: 'metadata'
    },
    
    // Composite Operations
    compositeOperations: {
      type: 'code',
      label: 'Operations (JSON)',
      language: 'json',
      placeholder: '[{"type": "resize", "width": 800}, {"type": "filter", "filterType": "grayscale"}]',
      description: 'Array of operations to apply in sequence',
      showIf: { operation: 'composite' },
      group: 'composite'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout
  },
  
  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'io', label: 'Input/Output', defaultOpen: true },
    { id: 'resize', label: 'Resize', defaultOpen: true },
    { id: 'crop', label: 'Crop', defaultOpen: true },
    { id: 'rotate', label: 'Rotate', defaultOpen: true },
    { id: 'flip', label: 'Flip', defaultOpen: true },
    { id: 'filter', label: 'Filter', defaultOpen: true },
    { id: 'adjust', label: 'Color Adjustment', defaultOpen: true },
    { id: 'blur', label: 'Blur', defaultOpen: true },
    { id: 'sharpen', label: 'Sharpen', defaultOpen: true },
    { id: 'text', label: 'Text', defaultOpen: true },
    { id: 'watermark', label: 'Watermark', defaultOpen: true },
    { id: 'overlay', label: 'Overlay', defaultOpen: true },
    { id: 'border', label: 'Border', defaultOpen: true },
    { id: 'corners', label: 'Corners', defaultOpen: true },
    { id: 'tint', label: 'Tint', defaultOpen: true },
    { id: 'trim', label: 'Trim', defaultOpen: true },
    { id: 'output', label: 'Output', defaultOpen: true },
    { id: 'metadata', label: 'Metadata', defaultOpen: true },
    { id: 'composite', label: 'Composite', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Resize Image',
      config: {
        operation: 'resize',
        width: 800,
        height: 600,
        fit: 'cover',
        format: 'jpeg',
        quality: 85
      }
    },
    {
      name: 'Add Watermark',
      config: {
        operation: 'watermark',
        text: '© 2024 My Company',
        watermarkPosition: 'bottom-right',
        watermarkOpacity: 0.5,
        fontSize: 18,
        fontColor: '#ffffff'
      }
    },
    {
      name: 'Apply Vintage Filter',
      config: {
        operation: 'filter',
        filterType: 'vintage',
        format: 'jpeg',
        quality: 90
      }
    },
    {
      name: 'Generate Thumbnail',
      config: {
        operation: 'thumbnail',
        width: 150,
        height: 150,
        fit: 'cover',
        position: 'attention',
        format: 'webp',
        quality: 80
      }
    }
  ]
};

export default editImageSchema;
