/**
 * Date & Time Node Schema
 * Format, manipulate, and compare dates with timezone support
 */

export default {
  type: 'date-time',
  category: 'processors',
  name: 'Date & Time',
  description: 'Format, manipulate, and compare dates with timezone support',
  icon: 'clock',
  color: '#10B981',
  hasErrorPort: true,
  
  inputs: [
    {
      id: 'input',
      name: 'Input',
      type: 'any',
      required: true
    }
  ],
  
  outputs: [
    {
      id: 'output',
      name: 'Result',
      type: 'json'
    }
  ],
  
  configSchema: {
    operation: {
      type: 'select',
      label: 'Operation',
      default: 'format',
      required: true,
      options: [
        { value: 'format', label: 'Format Date' },
        { value: 'add', label: 'Add to Date' },
        { value: 'subtract', label: 'Subtract from Date' },
        { value: 'diff', label: 'Get Time Between Dates' },
        { value: 'round', label: 'Round Date' },
        { value: 'extract', label: 'Extract Date Parts' },
        { value: 'convert', label: 'Convert Timezone' }
      ]
    },
    
    date: {
      type: 'string',
      label: 'Date',
      placeholder: 'now or 2024-01-15T10:30:00Z',
      description: 'Date to process (use "now" for current date/time)'
    },
    
    format: {
      type: 'string',
      label: 'Output Format',
      default: 'YYYY-MM-DD',
      placeholder: 'YYYY-MM-DD HH:mm:ss',
      description: 'Format string: YYYY=year, MM=month, DD=day, HH=hour, mm=minute, ss=second',
      showIf: { operation: ['format', 'add', 'subtract', 'round', 'convert'] }
    },
    
    amount: {
      type: 'number',
      label: 'Amount',
      default: 1,
      description: 'Number of units to add/subtract',
      showIf: { operation: ['add', 'subtract'] }
    },
    
    unit: {
      type: 'select',
      label: 'Unit',
      default: 'days',
      options: [
        { value: 'milliseconds', label: 'Milliseconds' },
        { value: 'seconds', label: 'Seconds' },
        { value: 'minutes', label: 'Minutes' },
        { value: 'hours', label: 'Hours' },
        { value: 'days', label: 'Days' },
        { value: 'weeks', label: 'Weeks' },
        { value: 'months', label: 'Months' },
        { value: 'years', label: 'Years' }
      ],
      showIf: { operation: ['add', 'subtract'] }
    },
    
    date2: {
      type: 'string',
      label: 'Second Date',
      placeholder: '2024-12-31T23:59:59Z',
      description: 'Date to compare with',
      showIf: { operation: 'diff' }
    },
    
    returnUnit: {
      type: 'select',
      label: 'Return Difference In',
      default: 'all',
      options: [
        { value: 'all', label: 'All Units' },
        { value: 'milliseconds', label: 'Milliseconds' },
        { value: 'seconds', label: 'Seconds' },
        { value: 'minutes', label: 'Minutes' },
        { value: 'hours', label: 'Hours' },
        { value: 'days', label: 'Days' },
        { value: 'weeks', label: 'Weeks' },
        { value: 'months', label: 'Months' },
        { value: 'years', label: 'Years' }
      ],
      showIf: { operation: 'diff' }
    },
    
    roundTo: {
      type: 'select',
      label: 'Round To',
      default: 'day',
      options: [
        { value: 'minute', label: 'Minute' },
        { value: 'hour', label: 'Hour' },
        { value: 'day', label: 'Day' },
        { value: 'week', label: 'Week' },
        { value: 'month', label: 'Month' },
        { value: 'year', label: 'Year' }
      ],
      showIf: { operation: 'round' }
    },
    
    roundMode: {
      type: 'select',
      label: 'Round Mode',
      default: 'nearest',
      options: [
        { value: 'nearest', label: 'Nearest' },
        { value: 'floor', label: 'Down (Floor)' },
        { value: 'ceil', label: 'Up (Ceiling)' }
      ],
      showIf: { operation: 'round' }
    },
    
    inputTimezone: {
      type: 'string',
      label: 'Input Timezone',
      placeholder: 'UTC, EST, PST, CET',
      description: 'Timezone of input date'
    },
    
    outputTimezone: {
      type: 'string',
      label: 'Output Timezone',
      placeholder: 'UTC, EST, PST, CET',
      description: 'Timezone for output',
      showIf: { operation: ['format', 'convert'] }
    },
    
    fromTimezone: {
      type: 'string',
      label: 'From Timezone',
      default: 'UTC',
      placeholder: 'UTC, EST, PST',
      showIf: { operation: 'convert' }
    },
    
    toTimezone: {
      type: 'string',
      label: 'To Timezone',
      default: 'UTC',
      placeholder: 'UTC, EST, PST',
      showIf: { operation: 'convert' }
    }
  }
};
