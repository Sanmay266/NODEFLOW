/**
 * PostgreSQL Node Schema
 * Execute SQL queries against PostgreSQL database
 */

export default {
  type: 'postgres',
  category: 'integrations',
  name: 'PostgreSQL',
  description: 'Execute SQL queries against PostgreSQL database',
  icon: '🐘',
  color: '#336791',
  hasErrorPort: true,
  requiresCredentials: true,
  
  inputs: [
    {
      id: 'input',
      name: 'Input',
      type: 'any',
      required: false
    }
  ],
  
  outputs: [
    {
      id: 'success',
      name: 'Success',
      type: 'object'
    },
    {
      id: 'error',
      name: 'Error',
      type: 'error'
    }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'postgres',
      label: 'Connect Credential',
      description: 'Select your saved postgres credential',
      required: false
    },
    operation: {
      type: 'select',
      label: 'Operation',
      default: 'executeQuery',
      required: true,
      options: [
        { value: 'executeQuery', label: 'Execute Query' }
      ]
    },
    
    query: {
      type: 'code',
      label: 'SQL Query',
      language: 'sql',
      required: true,
      placeholder: 'SELECT * FROM users WHERE id = $1',
      description: 'SQL query to execute. Use $1, $2, etc. for parameters'
    },
    
    parameters: {
      type: 'json',
      label: 'Query Parameters',
      placeholder: '[123, "active"]',
      description: 'JSON array of parameter values for $1, $2, etc.'
    }
  },
  
  credentials: {
    type: 'postgres',
    fields: [
      {
        name: 'connectionString',
        type: 'password',
        label: 'Connection String',
        required: true,
        placeholder: 'postgresql://user:password@localhost:5432/mydb',
        description: 'PostgreSQL connection string'
      }
    ]
  }
};
