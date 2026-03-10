/**
 * Natural Language to Expression Parser
 * 
 * Converts natural language descriptions into workflow expressions.
 * Examples:
 * - "get the email from previous node" → {{ $json.email }}
 * - "uppercase the name" → {{ $json.name.toUpperCase() }}
 * - "first 5 items" → {{ $json.slice(0, 5) }}
 * - "today's date" → {{ $now.toISOString() }}
 */

// Pattern definitions for natural language parsing
const PATTERNS = [
  // Field access patterns
  {
    patterns: [
      /^(?:get|grab|fetch|extract|use|the)\s+(?:the\s+)?["']?(\w+)["']?\s*(?:field|value|property)?$/i,
      /^["']?(\w+)["']?\s+(?:field|value|from\s+(?:the\s+)?(?:input|data|json))$/i,
      /^(?:access|read)\s+["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[1]} }}`
  },
  
  // Nested field access
  {
    patterns: [
      /^(?:get|grab|the)\s+["']?(\w+)["']?\s+(?:from|in|of)\s+["']?(\w+)["']?$/i,
      /^["']?(\w+)["']?\.["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[2]}.${match[1]} }}`
  },
  
  // From specific node
  {
    patterns: [
      /^(?:get|grab|the)\s+["']?(\w+)["']?\s+from\s+(?:node\s+)?["']?([^"']+)["']?$/i,
      /^["']?([^"']+)["']?\s+node(?:'s)?\s+["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $node["${match[2]}"].json.${match[1]} }}`
  },
  
  // String transformations
  {
    patterns: [
      /^(?:make|convert)?\s*["']?(\w+)["']?\s+(?:to\s+)?(?:upper\s*case|uppercase|caps|capital)$/i,
      /^upper\s*case\s+(?:the\s+)?["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[1]}.toUpperCase() }}`
  },
  {
    patterns: [
      /^(?:make|convert)?\s*["']?(\w+)["']?\s+(?:to\s+)?(?:lower\s*case|lowercase)$/i,
      /^lower\s*case\s+(?:the\s+)?["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[1]}.toLowerCase() }}`
  },
  {
    patterns: [
      /^trim\s+(?:the\s+)?["']?(\w+)["']?$/i,
      /^(?:remove\s+)?(?:white\s*)?space(?:s)?\s+(?:from\s+)?["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[1]}.trim() }}`
  },
  
  // Array operations
  {
    patterns: [
      /^(?:get\s+)?(?:the\s+)?first\s+(?:(\d+)\s+)?(?:item|element|record)s?(?:\s+(?:from|of|in)\s+["']?(\w+)["']?)?$/i,
    ],
    transform: (match) => {
      const count = match[1] || '1';
      const field = match[2] || '';
      if (count === '1') {
        return field ? `{{ $json.${field}[0] }}` : `{{ $json[0] }}`;
      }
      return field ? `{{ $json.${field}.slice(0, ${count}) }}` : `{{ $json.slice(0, ${count}) }}`;
    }
  },
  {
    patterns: [
      /^(?:get\s+)?(?:the\s+)?last\s+(?:(\d+)\s+)?(?:item|element|record)s?(?:\s+(?:from|of|in)\s+["']?(\w+)["']?)?$/i,
    ],
    transform: (match) => {
      const count = match[1] || '1';
      const field = match[2] || '';
      if (count === '1') {
        return field ? `{{ $json.${field}.slice(-1)[0] }}` : `{{ $json.slice(-1)[0] }}`;
      }
      return field ? `{{ $json.${field}.slice(-${count}) }}` : `{{ $json.slice(-${count}) }}`;
    }
  },
  {
    patterns: [
      /^(?:count|length|size|number)\s+(?:of\s+)?(?:items?\s+)?(?:in\s+)?["']?(\w+)["']?$/i,
      /^how\s+many\s+(?:items?\s+)?(?:in\s+)?["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[1]}.length }}`
  },
  {
    patterns: [
      /^join\s+["']?(\w+)["']?\s+(?:with|by|using)\s+["']([^"']+)["']$/i,
      /^combine\s+["']?(\w+)["']?\s+(?:with|using)\s+["']([^"']+)["']$/i,
    ],
    transform: (match) => `{{ $json.${match[1]}.join("${match[2]}") }}`
  },
  {
    patterns: [
      /^split\s+["']?(\w+)["']?\s+(?:by|on|using)\s+["']([^"']+)["']$/i,
    ],
    transform: (match) => `{{ $json.${match[1]}.split("${match[2]}") }}`
  },
  
  // Date/time patterns
  {
    patterns: [
      /^(?:current|today'?s?)\s+date$/i,
      /^(?:get\s+)?today$/i,
      /^now$/i,
    ],
    transform: () => `{{ $now.toISOString().split('T')[0] }}`
  },
  {
    patterns: [
      /^(?:current|now)\s+(?:date\s*(?:and\s*)?)?time$/i,
      /^(?:get\s+)?(?:the\s+)?timestamp$/i,
    ],
    transform: () => `{{ $now.toISOString() }}`
  },
  {
    patterns: [
      /^(?:current\s+)?year$/i,
    ],
    transform: () => `{{ $now.getFullYear() }}`
  },
  {
    patterns: [
      /^(?:current\s+)?month$/i,
    ],
    transform: () => `{{ $now.getMonth() + 1 }}`
  },
  {
    patterns: [
      /^(?:current\s+)?day(?:\s+of\s+(?:the\s+)?month)?$/i,
    ],
    transform: () => `{{ $now.getDate() }}`
  },
  
  // Math operations
  {
    patterns: [
      /^(?:add|plus|\+)\s+(\d+)\s+to\s+["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[2]} + ${match[1]} }}`
  },
  {
    patterns: [
      /^(?:subtract|minus|\-)\s+(\d+)\s+from\s+["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[2]} - ${match[1]} }}`
  },
  {
    patterns: [
      /^(?:multiply|times|\*)\s+["']?(\w+)["']?\s+by\s+(\d+)$/i,
    ],
    transform: (match) => `{{ $json.${match[1]} * ${match[2]} }}`
  },
  {
    patterns: [
      /^(?:divide|\/)\s+["']?(\w+)["']?\s+by\s+(\d+)$/i,
    ],
    transform: (match) => `{{ $json.${match[1]} / ${match[2]} }}`
  },
  {
    patterns: [
      /^round\s+["']?(\w+)["']?(?:\s+to\s+(\d+)\s+decimal(?:s)?)?$/i,
    ],
    transform: (match) => {
      const decimals = match[2] || '0';
      if (decimals === '0') {
        return `{{ Math.round($json.${match[1]}) }}`;
      }
      return `{{ $json.${match[1]}.toFixed(${decimals}) }}`;
    }
  },
  
  // Conditional/check patterns
  {
    patterns: [
      /^(?:is|check\s+if)\s+["']?(\w+)["']?\s+(?:is\s+)?empty$/i,
    ],
    transform: (match) => `{{ isEmpty($json.${match[1]}) }}`
  },
  {
    patterns: [
      /^(?:is|check\s+if)\s+["']?(\w+)["']?\s+(?:is\s+)?(?:not\s+empty|present|exists?)$/i,
    ],
    transform: (match) => `{{ isNotEmpty($json.${match[1]}) }}`
  },
  
  // String contains/includes
  {
    patterns: [
      /^(?:does\s+)?["']?(\w+)["']?\s+(?:contains?|includes?)\s+["']([^"']+)["']$/i,
      /^(?:check\s+if\s+)?["']?(\w+)["']?\s+has\s+["']([^"']+)["']$/i,
    ],
    transform: (match) => `{{ $json.${match[1]}.includes("${match[2]}") }}`
  },
  
  // Replace patterns
  {
    patterns: [
      /^replace\s+["']([^"']+)["']\s+with\s+["']([^"']+)["']\s+in\s+["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[3]}.replace("${match[1]}", "${match[2]}") }}`
  },
  {
    patterns: [
      /^replace\s+all\s+["']([^"']+)["']\s+with\s+["']([^"']+)["']\s+in\s+["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[3]}.replaceAll("${match[1]}", "${match[2]}") }}`
  },
  
  // Concatenation
  {
    patterns: [
      /^(?:combine|concat(?:enate)?|join)\s+["']?(\w+)["']?\s+(?:and|with|\+)\s+["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $json.${match[1]} + $json.${match[2]} }}`
  },
  {
    patterns: [
      /^["']?(\w+)["']?\s+(?:and|with|\+)\s+["']([^"']+)["']$/i,
    ],
    transform: (match) => `{{ $json.${match[1]} + "${match[2]}" }}`
  },
  
  // Environment variables
  {
    patterns: [
      /^(?:get\s+)?(?:env(?:ironment)?(?:\s+var(?:iable)?)?)\s+["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $env.${match[1]} }}`
  },
  
  // Input/previous node
  {
    patterns: [
      /^(?:all\s+)?(?:input|previous)\s+(?:data|json)$/i,
      /^(?:the\s+)?(?:whole|entire|full)\s+(?:input|data)$/i,
    ],
    transform: () => `{{ $json }}`
  },
  {
    patterns: [
      /^(?:input|previous)\s+(?:node'?s?\s+)?["']?(\w+)["']?$/i,
    ],
    transform: (match) => `{{ $input.${match[1]} }}`
  },
  
  // Random
  {
    patterns: [
      /^random\s+(?:number|value)$/i,
    ],
    transform: () => `{{ Math.random() }}`
  },
  {
    patterns: [
      /^random\s+(?:number|integer)\s+(?:between|from)\s+(\d+)\s+(?:and|to)\s+(\d+)$/i,
    ],
    transform: (match) => `{{ Math.floor(Math.random() * (${match[2]} - ${match[1]} + 1)) + ${match[1]} }}`
  },
  
  // UUID/ID generation
  {
    patterns: [
      /^(?:generate\s+)?(?:a\s+)?(?:new\s+)?(?:uuid|unique\s+id|guid)$/i,
    ],
    transform: () => `{{ crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).substr(2) }}`
  },
];

// Common field name aliases
const FIELD_ALIASES = {
  'mail': 'email',
  'e-mail': 'email',
  'firstname': 'firstName',
  'first name': 'firstName',
  'lastname': 'lastName',
  'last name': 'lastName',
  'fullname': 'fullName',
  'full name': 'fullName',
  'phone': 'phone',
  'telephone': 'phone',
  'tel': 'phone',
  'address': 'address',
  'id': 'id',
  'identifier': 'id',
  'user id': 'userId',
  'userid': 'userId',
  'username': 'username',
  'user name': 'username',
  'password': 'password',
  'pass': 'password',
  'title': 'title',
  'description': 'description',
  'desc': 'description',
  'content': 'content',
  'body': 'body',
  'message': 'message',
  'msg': 'message',
  'status': 'status',
  'state': 'status',
  'type': 'type',
  'category': 'category',
  'tag': 'tag',
  'tags': 'tags',
  'label': 'label',
  'labels': 'labels',
  'price': 'price',
  'cost': 'price',
  'amount': 'amount',
  'total': 'total',
  'quantity': 'quantity',
  'qty': 'quantity',
  'count': 'count',
  'date': 'date',
  'time': 'time',
  'datetime': 'datetime',
  'timestamp': 'timestamp',
  'created': 'createdAt',
  'created at': 'createdAt',
  'updated': 'updatedAt',
  'updated at': 'updatedAt',
  'url': 'url',
  'link': 'url',
  'image': 'image',
  'img': 'image',
  'photo': 'image',
  'picture': 'image',
  'file': 'file',
  'attachment': 'attachment',
  'data': 'data',
  'result': 'result',
  'results': 'results',
  'response': 'response',
  'items': 'items',
  'list': 'items',
  'array': 'items',
  'records': 'records',
  'rows': 'rows',
};

/**
 * Parse natural language input and convert to expression
 * @param {string} input - Natural language input
 * @param {Object} context - Context with available fields and node names
 * @returns {Object} { expression: string, confidence: number, explanation: string }
 */
export function parseNaturalLanguage(input, context = {}) {
  if (!input || typeof input !== 'string') {
    return { expression: null, confidence: 0, explanation: 'Empty input' };
  }

  const trimmedInput = input.trim();
  
  // If already looks like an expression, return as-is
  if (trimmedInput.startsWith('{{') || trimmedInput.startsWith('$')) {
    return { 
      expression: trimmedInput.startsWith('{{') ? trimmedInput : `{{ ${trimmedInput} }}`,
      confidence: 1,
      explanation: 'Already an expression'
    };
  }

  // Normalize input - replace field aliases
  let normalizedInput = trimmedInput.toLowerCase();
  for (const [alias, canonical] of Object.entries(FIELD_ALIASES)) {
    const regex = new RegExp(`\\b${alias}\\b`, 'gi');
    normalizedInput = normalizedInput.replace(regex, canonical);
  }

  // Try each pattern
  for (const { patterns, transform } of PATTERNS) {
    for (const pattern of patterns) {
      const match = normalizedInput.match(pattern);
      if (match) {
        try {
          const expression = transform(match);
          return {
            expression,
            confidence: 0.9,
            explanation: `Converted "${trimmedInput}" to expression`
          };
        } catch (e) {
          continue;
        }
      }
    }
  }

  // Fallback: try to extract a simple field name
  const simpleFieldMatch = trimmedInput.match(/^["']?(\w+)["']?$/);
  if (simpleFieldMatch) {
    const fieldName = FIELD_ALIASES[simpleFieldMatch[1].toLowerCase()] || simpleFieldMatch[1];
    return {
      expression: `{{ $json.${fieldName} }}`,
      confidence: 0.6,
      explanation: `Interpreted as field access: ${fieldName}`
    };
  }

  // No match found
  return {
    expression: null,
    confidence: 0,
    explanation: 'Could not parse natural language input'
  };
}

/**
 * Get suggestions for natural language input
 * @param {string} input - Partial natural language input
 * @returns {Array} Array of suggestion objects
 */
export function getNaturalLanguageSuggestions(input) {
  if (!input || input.length < 2) return [];

  const suggestions = [];
  const lowerInput = input.toLowerCase();

  // Common natural language templates
  const templates = [
    { text: 'get the {field}', description: 'Access a field from input data' },
    { text: 'get {field} from {node}', description: 'Access field from specific node' },
    { text: 'uppercase {field}', description: 'Convert field to uppercase' },
    { text: 'lowercase {field}', description: 'Convert field to lowercase' },
    { text: 'first {n} items', description: 'Get first N items from array' },
    { text: 'last item', description: 'Get last item from array' },
    { text: 'count of {field}', description: 'Get length of array' },
    { text: 'join {field} with ","', description: 'Join array with separator' },
    { text: 'split {field} by ","', description: 'Split string into array' },
    { text: 'today\'s date', description: 'Current date' },
    { text: 'current timestamp', description: 'Current date and time' },
    { text: 'add {n} to {field}', description: 'Add number to field' },
    { text: 'round {field}', description: 'Round number' },
    { text: 'is {field} empty', description: 'Check if field is empty' },
    { text: '{field} contains "{text}"', description: 'Check if field contains text' },
    { text: 'replace "{old}" with "{new}" in {field}', description: 'Replace text in field' },
    { text: 'combine {field1} and {field2}', description: 'Concatenate two fields' },
    { text: 'random number between {min} and {max}', description: 'Generate random number' },
    { text: 'all input data', description: 'Get entire input object' },
    { text: 'env {variable}', description: 'Get environment variable' },
  ];

  for (const template of templates) {
    if (template.text.toLowerCase().includes(lowerInput) ||
        template.description.toLowerCase().includes(lowerInput)) {
      suggestions.push({
        label: template.text,
        description: template.description,
        type: 'template'
      });
    }
  }

  return suggestions.slice(0, 8);
}

/**
 * Check if input looks like natural language (vs expression syntax)
 * @param {string} input - Input to check
 * @returns {boolean}
 */
export function isNaturalLanguage(input) {
  if (!input) return false;
  
  // Expression syntax indicators
  if (input.includes('{{') || input.includes('}}')) return false;
  if (input.startsWith('$')) return false;
  if (input.includes('=>')) return false;
  if (/^\s*\(.*\)\s*$/.test(input)) return false;
  
  // Natural language indicators
  const nlIndicators = [
    /^(get|grab|fetch|extract|use|the|my|a|an)\s/i,
    /\s(from|to|with|by|in|of|and|or)\s/i,
    /(uppercase|lowercase|trim|split|join|count|first|last|add|subtract|multiply|divide)/i,
    /(today|now|current|random|empty|contains)/i,
  ];
  
  return nlIndicators.some(pattern => pattern.test(input));
}

export default {
  parseNaturalLanguage,
  getNaturalLanguageSuggestions,
  isNaturalLanguage,
  FIELD_ALIASES
};
