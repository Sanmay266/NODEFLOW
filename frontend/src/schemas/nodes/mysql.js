/**
 * MySQL Node Schema
 * Execute MySQL database queries
 */

import { COMMON_FIELDS } from '../common-fields.js';

const mysqlSchema = {
  type: 'mysql',
  category: 'integrations',
  name: 'MySQL',
  description: 'Execute MySQL database queries: select, insert, update, delete, raw SQL',
  icon: '🐬',
  color: '#00758F',
  hasErrorPort: true,
  credentialType: 'mysql',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'mysql',
      label: 'Connect Credential',
      description: 'Select your saved mysql credential',
      required: false
    },
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'select', label: 'Select (read data)' },
        { value: 'insert', label: 'Insert (create row)' },
        { value: 'update', label: 'Update (modify rows)' },
        { value: 'delete', label: 'Delete (remove rows)' },
        { value: 'raw', label: 'Raw Query (custom SQL)' }
      ],
      default: 'select',
      group: 'operation'
    },
    
    table: {
      type: 'string',
      label: 'Table',
      placeholder: 'users',
      description: 'Database table name',
      showIf: { operation: ['select', 'insert', 'update', 'delete'] },
      group: 'query'
    },
    
    columns: {
      type: 'string',
      label: 'Columns',
      default: '*',
      placeholder: 'id, name, email',
      description: 'Columns to select (comma-separated). Use * for all.',
      showIf: { operation: 'select' },
      group: 'query'
    },
    
    where: {
      type: 'string',
      label: 'WHERE Clause',
      placeholder: 'id = 1 AND status = "active"',
      description: 'Filter condition (without WHERE keyword). Required for update/delete.',
      showIf: { operation: ['select', 'update', 'delete'] },
      group: 'query'
    },
    
    orderBy: {
      type: 'string',
      label: 'ORDER BY',
      placeholder: 'created_at DESC',
      description: 'Sort order',
      showIf: { operation: 'select' },
      group: 'query'
    },
    
    limit: {
      type: 'number',
      label: 'Limit',
      placeholder: '100',
      description: 'Maximum rows to return',
      showIf: { operation: 'select' },
      group: 'query'
    },
    
    values: {
      type: 'json',
      label: 'Values',
      placeholder: '{"name": "John", "email": "{{inputs.email}}"}',
      description: 'Column values for insert/update. Use {{inputs.field}} for dynamic values.',
      showIf: { operation: ['insert', 'update'] },
      group: 'data'
    },
    
    query: {
      type: 'code',
      label: 'Raw Query',
      language: 'sql',
      placeholder: 'SELECT * FROM users WHERE created_at > NOW() - INTERVAL 7 DAY',
      description: 'Custom SQL query. Be careful with user input to prevent SQL injection.',
      showIf: { operation: 'raw' },
      group: 'query'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'query', label: 'Query', defaultOpen: true },
    { id: 'data', label: 'Data', defaultOpen: true }
  ],
  
  examples: [
    {
      name: 'Select All Users',
      config: {
        operation: 'select',
        table: 'users',
        columns: '*',
        orderBy: 'created_at DESC',
        limit: 100
      }
    },
    {
      name: 'Select with Filter',
      config: {
        operation: 'select',
        table: 'orders',
        columns: 'id, customer_id, total, status',
        where: 'status = "pending" AND total > 100',
        orderBy: 'created_at DESC'
      }
    },
    {
      name: 'Insert Row',
      config: {
        operation: 'insert',
        table: 'users',
        values: '{"name": "{{inputs.name}}", "email": "{{inputs.email}}", "created_at": "NOW()"}'
      }
    },
    {
      name: 'Update Row',
      config: {
        operation: 'update',
        table: 'users',
        values: '{"status": "active", "updated_at": "NOW()"}',
        where: 'id = {{inputs.userId}}'
      }
    },
    {
      name: 'Delete Row',
      config: {
        operation: 'delete',
        table: 'sessions',
        where: 'expires_at < NOW()'
      }
    },
    {
      name: 'Raw Query - Join',
      config: {
        operation: 'raw',
        query: 'SELECT u.name, COUNT(o.id) as order_count FROM users u LEFT JOIN orders o ON u.id = o.user_id GROUP BY u.id ORDER BY order_count DESC LIMIT 10'
      }
    }
  ]
};

export default mysqlSchema;
