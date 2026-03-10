/**
 * Expression Utilities
 * 
 * Provides parsing, evaluation, and autocomplete functionality
 * for workflow expressions like {{ $json.field }} or {{ $node["Name"].json.data }}
 */

/**
 * Built-in expression variables
 */
export const EXPRESSION_VARIABLES = {
  $json: {
    label: '$json',
    description: 'Current node input data',
    type: 'variable',
    detail: 'object'
  },
  $input: {
    label: '$input',
    description: 'Input data from previous node',
    type: 'variable',
    detail: 'object'
  },
  $node: {
    label: '$node',
    description: 'Access data from specific nodes',
    type: 'variable',
    detail: 'object'
  },
  $env: {
    label: '$env',
    description: 'Environment variables',
    type: 'variable',
    detail: 'object'
  },
  $workflow: {
    label: '$workflow',
    description: 'Current workflow metadata',
    type: 'variable',
    detail: 'object'
  },
  $execution: {
    label: '$execution',
    description: 'Current execution context',
    type: 'variable',
    detail: 'object'
  },
  $now: {
    label: '$now',
    description: 'Current timestamp',
    type: 'variable',
    detail: 'Date'
  },
  $today: {
    label: '$today',
    description: 'Today\'s date (start of day)',
    type: 'variable',
    detail: 'Date'
  },
  $itemIndex: {
    label: '$itemIndex',
    description: 'Current item index in loop',
    type: 'variable',
    detail: 'number'
  },
  $runIndex: {
    label: '$runIndex',
    description: 'Current execution run index',
    type: 'variable',
    detail: 'number'
  }
};

/**
 * Built-in expression functions organized by category
 */
export const EXPRESSION_FUNCTIONS = {
  // String functions
  String: {
    toUpperCase: { params: '()', description: 'Convert to uppercase', returnType: 'string' },
    toLowerCase: { params: '()', description: 'Convert to lowercase', returnType: 'string' },
    trim: { params: '()', description: 'Remove whitespace from both ends', returnType: 'string' },
    trimStart: { params: '()', description: 'Remove whitespace from start', returnType: 'string' },
    trimEnd: { params: '()', description: 'Remove whitespace from end', returnType: 'string' },
    split: { params: '(separator)', description: 'Split string into array', returnType: 'array' },
    slice: { params: '(start, end?)', description: 'Extract portion of string', returnType: 'string' },
    substring: { params: '(start, end?)', description: 'Extract characters between indices', returnType: 'string' },
    replace: { params: '(search, replace)', description: 'Replace first occurrence', returnType: 'string' },
    replaceAll: { params: '(search, replace)', description: 'Replace all occurrences', returnType: 'string' },
    includes: { params: '(search)', description: 'Check if string contains value', returnType: 'boolean' },
    startsWith: { params: '(search)', description: 'Check if string starts with value', returnType: 'boolean' },
    endsWith: { params: '(search)', description: 'Check if string ends with value', returnType: 'boolean' },
    padStart: { params: '(length, char?)', description: 'Pad string at start', returnType: 'string' },
    padEnd: { params: '(length, char?)', description: 'Pad string at end', returnType: 'string' },
    repeat: { params: '(count)', description: 'Repeat string n times', returnType: 'string' },
    charAt: { params: '(index)', description: 'Get character at index', returnType: 'string' },
    length: { params: '', description: 'String length', returnType: 'number', isProperty: true }
  },
  
  // Array functions
  Array: {
    length: { params: '', description: 'Array length', returnType: 'number', isProperty: true },
    join: { params: '(separator?)', description: 'Join array elements', returnType: 'string' },
    slice: { params: '(start, end?)', description: 'Extract portion of array', returnType: 'array' },
    concat: { params: '(...arrays)', description: 'Merge arrays', returnType: 'array' },
    includes: { params: '(value)', description: 'Check if array contains value', returnType: 'boolean' },
    indexOf: { params: '(value)', description: 'Find index of value', returnType: 'number' },
    find: { params: '(fn)', description: 'Find first matching element', returnType: 'any' },
    filter: { params: '(fn)', description: 'Filter elements by condition', returnType: 'array' },
    map: { params: '(fn)', description: 'Transform each element', returnType: 'array' },
    reduce: { params: '(fn, initial?)', description: 'Reduce to single value', returnType: 'any' },
    sort: { params: '(fn?)', description: 'Sort array elements', returnType: 'array' },
    reverse: { params: '()', description: 'Reverse array order', returnType: 'array' },
    flat: { params: '(depth?)', description: 'Flatten nested arrays', returnType: 'array' },
    first: { params: '()', description: 'Get first element', returnType: 'any' },
    last: { params: '()', description: 'Get last element', returnType: 'any' }
  },
  
  // Number/Math functions
  Math: {
    round: { params: '(value)', description: 'Round to nearest integer', returnType: 'number' },
    floor: { params: '(value)', description: 'Round down', returnType: 'number' },
    ceil: { params: '(value)', description: 'Round up', returnType: 'number' },
    abs: { params: '(value)', description: 'Absolute value', returnType: 'number' },
    min: { params: '(...values)', description: 'Minimum value', returnType: 'number' },
    max: { params: '(...values)', description: 'Maximum value', returnType: 'number' },
    random: { params: '()', description: 'Random number 0-1', returnType: 'number' },
    pow: { params: '(base, exp)', description: 'Power of', returnType: 'number' },
    sqrt: { params: '(value)', description: 'Square root', returnType: 'number' },
    toFixed: { params: '(digits)', description: 'Format to fixed decimals', returnType: 'string' }
  },
  
  // Date functions
  Date: {
    now: { params: '()', description: 'Current timestamp', returnType: 'number' },
    toISOString: { params: '()', description: 'ISO date string', returnType: 'string' },
    toLocaleDateString: { params: '(locale?)', description: 'Localized date', returnType: 'string' },
    toLocaleTimeString: { params: '(locale?)', description: 'Localized time', returnType: 'string' },
    getFullYear: { params: '()', description: 'Get year', returnType: 'number' },
    getMonth: { params: '()', description: 'Get month (0-11)', returnType: 'number' },
    getDate: { params: '()', description: 'Get day of month', returnType: 'number' },
    getDay: { params: '()', description: 'Get day of week', returnType: 'number' },
    getHours: { params: '()', description: 'Get hours', returnType: 'number' },
    getMinutes: { params: '()', description: 'Get minutes', returnType: 'number' },
    getSeconds: { params: '()', description: 'Get seconds', returnType: 'number' },
    getTime: { params: '()', description: 'Get timestamp', returnType: 'number' }
  },
  
  // Object functions
  Object: {
    keys: { params: '(obj)', description: 'Get object keys', returnType: 'array' },
    values: { params: '(obj)', description: 'Get object values', returnType: 'array' },
    entries: { params: '(obj)', description: 'Get key-value pairs', returnType: 'array' },
    assign: { params: '(target, ...sources)', description: 'Merge objects', returnType: 'object' },
    hasOwnProperty: { params: '(key)', description: 'Check if key exists', returnType: 'boolean' }
  },
  
  // JSON functions
  JSON: {
    stringify: { params: '(value, replacer?, space?)', description: 'Convert to JSON string', returnType: 'string' },
    parse: { params: '(text)', description: 'Parse JSON string', returnType: 'any' }
  },
  
  // Utility functions
  Utility: {
    isEmpty: { params: '(value)', description: 'Check if empty/null/undefined', returnType: 'boolean' },
    isNotEmpty: { params: '(value)', description: 'Check if not empty', returnType: 'boolean' },
    isDefined: { params: '(value)', description: 'Check if defined', returnType: 'boolean' },
    isNull: { params: '(value)', description: 'Check if null', returnType: 'boolean' },
    isNumber: { params: '(value)', description: 'Check if number', returnType: 'boolean' },
    isString: { params: '(value)', description: 'Check if string', returnType: 'boolean' },
    isArray: { params: '(value)', description: 'Check if array', returnType: 'boolean' },
    isObject: { params: '(value)', description: 'Check if object', returnType: 'boolean' },
    toNumber: { params: '(value)', description: 'Convert to number', returnType: 'number' },
    toString: { params: '(value)', description: 'Convert to string', returnType: 'string' },
    toBoolean: { params: '(value)', description: 'Convert to boolean', returnType: 'boolean' }
  }
};

/**
 * Parse an expression string and extract its components
 * @param {string} expression - The expression to parse
 * @returns {Object} Parsed expression info
 */
export function parseExpression(expression) {
  if (!expression || typeof expression !== 'string') {
    return { isExpression: false, raw: expression };
  }

  // Check for expression syntax {{ ... }}
  const expressionMatch = expression.match(/\{\{(.+?)\}\}/g);
  if (!expressionMatch) {
    return { isExpression: false, raw: expression };
  }

  const expressions = expressionMatch.map(match => {
    const inner = match.slice(2, -2).trim();
    return {
      full: match,
      inner,
      variables: extractVariables(inner),
      functions: extractFunctions(inner)
    };
  });

  return {
    isExpression: true,
    raw: expression,
    expressions,
    hasMultiple: expressions.length > 1
  };
}

/**
 * Extract variable references from expression
 */
function extractVariables(expr) {
  const variables = [];
  const varPattern = /\$(\w+)(?:\["([^"]+)"\])?(?:\.(\w+))?/g;
  let match;
  
  while ((match = varPattern.exec(expr)) !== null) {
    variables.push({
      name: `$${match[1]}`,
      nodeName: match[2] || null,
      path: match[3] || null,
      full: match[0]
    });
  }
  
  return variables;
}

/**
 * Extract function calls from expression
 */
function extractFunctions(expr) {
  const functions = [];
  const funcPattern = /\.(\w+)\s*\(/g;
  let match;
  
  while ((match = funcPattern.exec(expr)) !== null) {
    functions.push(match[1]);
  }
  
  return functions;
}

/**
 * Evaluate an expression with given context data
 * @param {string} expression - The expression to evaluate
 * @param {Object} context - Context data including upstream node outputs
 * @returns {any} Evaluated result
 */
export function evaluateExpression(expression, context = {}) {
  if (!expression || typeof expression !== 'string') {
    return expression;
  }

  // If no expression syntax, return as-is
  if (!expression.includes('{{')) {
    return expression;
  }

  try {
    // Replace expression blocks with evaluated values
    const result = expression.replace(/\{\{(.+?)\}\}/g, (match, inner) => {
      const trimmed = inner.trim();
      const evaluated = evaluateInner(trimmed, context);
      
      // If the entire expression is just one block, return the raw value
      if (match === expression.trim()) {
        return evaluated;
      }
      
      // Otherwise stringify for concatenation
      return typeof evaluated === 'object' 
        ? JSON.stringify(evaluated) 
        : String(evaluated ?? '');
    });

    // If result is the same as input (single expression), parse it
    if (result !== expression && expression.trim().startsWith('{{') && expression.trim().endsWith('}}')) {
      try {
        return JSON.parse(result);
      } catch {
        return result;
      }
    }

    return result;
  } catch (error) {
    throw new Error(`Expression error: ${error.message}`);
  }
}

/**
 * Build evaluation context for expressions
 */
function buildEvalContext(context) {
  const evalContext = {};

  evalContext.$json = context.$json || context._mock || getFirstNodeData(context) || {};
  evalContext.$input = context.$input || context._mock || getFirstNodeData(context) || {};
  evalContext.$node = buildNodeAccessor(context);
  evalContext.$env = context.$env || {};
  evalContext.$workflow = context.$workflow || {};
  evalContext.$execution = context.$execution || {};
  evalContext.$now = new Date();
  evalContext.$today = new Date(new Date().setHours(0, 0, 0, 0));
  evalContext.$itemIndex = context.$itemIndex || 0;
  evalContext.$runIndex = context.$runIndex || 0;

  // Utility functions
  evalContext.isEmpty = (v) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
  evalContext.isNotEmpty = (v) => !evalContext.isEmpty(v);
  evalContext.isDefined = (v) => v !== undefined;
  evalContext.isNull = (v) => v === null;
  evalContext.isNumber = (v) => typeof v === 'number' && !isNaN(v);
  evalContext.isString = (v) => typeof v === 'string';
  evalContext.isArray = (v) => Array.isArray(v);
  evalContext.isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  evalContext.toNumber = (v) => Number(v);
  evalContext.toString = (v) => String(v);
  evalContext.toBoolean = (v) => Boolean(v);

  return evalContext;
}

/**
 * Evaluate inner expression content
 */
function evaluateInner(expr, context) {
  // Build evaluation context
  const evalContext = buildEvalContext(context);

  // Create safe evaluation function
  const safeEval = new Function(
    ...Object.keys(evalContext),
    `"use strict"; try { return ${expr}; } catch(e) { throw new Error(e.message); }`
  );

  return safeEval(...Object.values(evalContext));
}

/**
 * Get first available node data from context
 */
function getFirstNodeData(context) {
  for (const key of Object.keys(context)) {
    if (key !== '_mock' && key !== '$json' && key !== '$input' && context[key]?.data) {
      return context[key].data;
    }
  }
  return {};
}

/**
 * Build $node accessor object
 */
function buildNodeAccessor(context) {
  const accessor = {};
  
  for (const [key, value] of Object.entries(context)) {
    if (key.startsWith('$') || key === '_mock') continue;
    
    accessor[key] = {
      json: value?.data || value || {},
      params: value?.params || {},
      context: value?.context || {}
    };
  }
  
  return accessor;
}

/**
 * Get autocomplete suggestions based on cursor position
 * @param {string} text - Current input text
 * @param {number} position - Cursor position
 * @param {Object} upstreamData - Data from upstream nodes
 * @param {Array} nodeNames - Available node names
 * @returns {Array} Suggestion objects
 */
export function getExpressionSuggestions(text, position, upstreamData = {}, nodeNames = []) {
  const suggestions = [];
  
  // Get text before cursor
  const beforeCursor = text.slice(0, position);
  
  // Check if we're inside an expression block
  const lastOpenBrace = beforeCursor.lastIndexOf('{{');
  const lastCloseBrace = beforeCursor.lastIndexOf('}}');
  const insideExpression = lastOpenBrace > lastCloseBrace;
  
  // Get the current token being typed
  const tokenMatch = beforeCursor.match(/[\w$."'\[\]]+$/);
  const currentToken = tokenMatch ? tokenMatch[0] : '';
  const tokenStart = position - currentToken.length;
  
  // If starting to type $ or inside expression
  if (currentToken.startsWith('$') || insideExpression) {
    // Variable suggestions
    if (currentToken === '$' || currentToken === '' || !currentToken.includes('.')) {
      for (const [name, info] of Object.entries(EXPRESSION_VARIABLES)) {
        if (name.toLowerCase().startsWith(currentToken.toLowerCase())) {
          suggestions.push({
            ...info,
            insertText: name,
            replaceFrom: tokenStart,
            replaceTo: position
          });
        }
      }
    }
    
    // Node name suggestions after $node[" 
    if (currentToken.includes('$node["') || currentToken.includes("$node['")) {
      const quoteChar = currentToken.includes('["') ? '"' : "'";
      const afterQuote = currentToken.split(/\["|\['/)[1] || '';
      
      for (const nodeName of nodeNames) {
        if (nodeName.toLowerCase().includes(afterQuote.toLowerCase())) {
          suggestions.push({
            label: nodeName,
            type: 'node',
            description: `Reference ${nodeName} node data`,
            detail: 'node',
            insertText: `$node["${nodeName}"].json`,
            replaceFrom: tokenStart,
            replaceTo: position
          });
        }
      }
    }
    
    // Field suggestions after $json. or $node["Name"].json.
    const fieldMatch = currentToken.match(/\$(?:json|input|node\["[^"]+"\]\.json)\.(.*)$/);
    if (fieldMatch) {
      const fieldPath = fieldMatch[1];
      const pathParts = fieldPath.split('.').filter(Boolean);
      const lastPart = pathParts.pop() || '';
      
      // Get the data object to suggest fields from
      let dataObj = upstreamData.$json || upstreamData._mock || getFirstNodeData(upstreamData);
      
      // Navigate to the current path
      for (const part of pathParts) {
        if (dataObj && typeof dataObj === 'object') {
          dataObj = dataObj[part];
        }
      }
      
      // Suggest fields from current object
      if (dataObj && typeof dataObj === 'object') {
        for (const key of Object.keys(dataObj)) {
          if (key.toLowerCase().startsWith(lastPart.toLowerCase())) {
            const value = dataObj[key];
            const valueType = Array.isArray(value) ? 'array' : typeof value;
            
            suggestions.push({
              label: key,
              type: 'field',
              description: `${valueType}: ${formatPreview(value)}`,
              detail: valueType,
              insertText: key,
              replaceFrom: position - lastPart.length,
              replaceTo: position
            });
          }
        }
      }
    }
    
    // Method suggestions after a value
    if (currentToken.endsWith('.') || /\.\w*$/.test(currentToken)) {
      const methodPrefix = currentToken.match(/\.(\w*)$/)?.[1] || '';
      
      // Add string methods
      for (const [method, info] of Object.entries(EXPRESSION_FUNCTIONS.String)) {
        if (method.toLowerCase().startsWith(methodPrefix.toLowerCase())) {
          suggestions.push({
            label: method + (info.isProperty ? '' : info.params),
            type: 'function',
            description: info.description,
            detail: info.returnType,
            insertText: method + (info.isProperty ? '' : '()'),
            replaceFrom: position - methodPrefix.length,
            replaceTo: position
          });
        }
      }
      
      // Add array methods
      for (const [method, info] of Object.entries(EXPRESSION_FUNCTIONS.Array)) {
        if (method.toLowerCase().startsWith(methodPrefix.toLowerCase())) {
          suggestions.push({
            label: method + (info.isProperty ? '' : info.params),
            type: 'function',
            description: info.description,
            detail: info.returnType,
            insertText: method + (info.isProperty ? '' : '()'),
            replaceFrom: position - methodPrefix.length,
            replaceTo: position
          });
        }
      }
    }
  }
  
  // If not in expression and typing, suggest starting an expression
  if (!insideExpression && currentToken.length > 0) {
    suggestions.push({
      label: '{{ expression }}',
      type: 'variable',
      description: 'Insert dynamic expression',
      detail: 'expression',
      insertText: '{{ $json }}',
      replaceFrom: tokenStart,
      replaceTo: position
    });
  }
  
  // Sort suggestions by relevance
  suggestions.sort((a, b) => {
    // Prioritize exact prefix matches
    const aExact = a.label.toLowerCase().startsWith(currentToken.toLowerCase());
    const bExact = b.label.toLowerCase().startsWith(currentToken.toLowerCase());
    if (aExact && !bExact) return -1;
    if (!aExact && bExact) return 1;
    
    // Then by type priority
    const typePriority = { variable: 0, field: 1, node: 2, function: 3 };
    return (typePriority[a.type] || 99) - (typePriority[b.type] || 99);
  });
  
  return suggestions.slice(0, 15); // Limit to 15 suggestions
}

/**
 * Format a value for preview display
 */
function formatPreview(value) {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') {
    return value.length > 30 ? `"${value.slice(0, 30)}..."` : `"${value}"`;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `[${value.length} items]`;
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value);
    return `{${keys.slice(0, 3).join(', ')}${keys.length > 3 ? '...' : ''}}`;
  }
  return String(value);
}

/**
 * Validate an expression syntax
 * @param {string} expression - Expression to validate
 * @returns {Object} Validation result with isValid and error
 */
export function validateExpression(expression) {
  if (!expression || typeof expression !== 'string') {
    return { isValid: true, error: null };
  }

  // Check for balanced braces
  const openCount = (expression.match(/\{\{/g) || []).length;
  const closeCount = (expression.match(/\}\}/g) || []).length;
  
  if (openCount !== closeCount) {
    return { 
      isValid: false, 
      error: 'Unbalanced expression braces {{ }}' 
    };
  }

  // Try to parse each expression block
  const blocks = expression.match(/\{\{(.+?)\}\}/g) || [];
  for (const block of blocks) {
    const inner = block.slice(2, -2).trim();
    try {
      // Basic syntax check using Function constructor
      new Function(`return ${inner}`);
    } catch (e) {
      return { 
        isValid: false, 
        error: `Invalid expression: ${e.message}` 
      };
    }
  }

  return { isValid: true, error: null };
}

export default {
  parseExpression,
  evaluateExpression,
  getExpressionSuggestions,
  validateExpression,
  EXPRESSION_VARIABLES,
  EXPRESSION_FUNCTIONS
};
