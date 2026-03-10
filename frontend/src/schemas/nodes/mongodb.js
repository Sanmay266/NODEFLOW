/**
 * MongoDB Node Schema
 * Full MongoDB database operations including CRUD, aggregation, indexes, and bulk operations
 */

import { COMMON_FIELDS } from '../common-fields.js';

const mongodbSchema = {
  type: 'mongodb',
  category: 'databases',
  name: 'MongoDB',
  description: 'MongoDB: CRUD, aggregation, indexes, bulk operations, transactions',
  icon: '🍃',
  color: '#47A248',
  hasErrorPort: true,
  credentialType: 'mongodb',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'mongodb',
      label: 'Connect Credential',
      description: 'Select your saved mongodb credential',
      required: false
    },
    // Connection
    connectionString: {
      type: 'password',
      label: 'Connection String',
      placeholder: 'mongodb+srv://user:pass@cluster.mongodb.net',
      description: 'MongoDB connection URI',
      group: 'connection'
    },
    
    database: {
      type: 'string',
      label: 'Database',
      placeholder: 'mydb',
      description: 'Database name',
      required: true,
      group: 'connection'
    },
    
    collection: {
      type: 'string',
      label: 'Collection',
      placeholder: 'users',
      description: 'Collection name',
      required: true,
      group: 'connection'
    },
    
    // Operation
    operation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'find', label: 'Find (Query Multiple)' },
        { value: 'findOne', label: 'Find One' },
        { value: 'insertOne', label: 'Insert One' },
        { value: 'insertMany', label: 'Insert Many' },
        { value: 'updateOne', label: 'Update One' },
        { value: 'updateMany', label: 'Update Many' },
        { value: 'replaceOne', label: 'Replace One' },
        { value: 'deleteOne', label: 'Delete One' },
        { value: 'deleteMany', label: 'Delete Many' },
        { value: 'aggregate', label: 'Aggregate Pipeline' },
        { value: 'countDocuments', label: 'Count Documents' },
        { value: 'estimatedCount', label: 'Estimated Count' },
        { value: 'distinct', label: 'Distinct Values' },
        { value: 'findOneAndUpdate', label: 'Find One and Update' },
        { value: 'findOneAndReplace', label: 'Find One and Replace' },
        { value: 'findOneAndDelete', label: 'Find One and Delete' },
        { value: 'bulkWrite', label: 'Bulk Write' },
        { value: 'createIndex', label: 'Create Index' },
        { value: 'dropIndex', label: 'Drop Index' },
        { value: 'listIndexes', label: 'List Indexes' },
        { value: 'listCollections', label: 'List Collections' },
        { value: 'createCollection', label: 'Create Collection' },
        { value: 'dropCollection', label: 'Drop Collection' },
        { value: 'watch', label: 'Watch (Change Stream)' }
      ],
      default: 'find',
      group: 'operation'
    },
    
    // Query/Filter
    query: {
      type: 'code',
      label: 'Query / Filter',
      language: 'json',
      placeholder: '{"status": "active", "age": {"$gte": 18}}',
      description: 'MongoDB query filter document',
      default: '{}',
      showIf: { operation: ['find', 'findOne', 'updateOne', 'updateMany', 'replaceOne', 'deleteOne', 'deleteMany', 'countDocuments', 'findOneAndUpdate', 'findOneAndReplace', 'findOneAndDelete'] },
      group: 'query'
    },
    
    // Document/Update
    document: {
      type: 'code',
      label: 'Document',
      language: 'json',
      placeholder: '{"name": "John", "email": "john@example.com"}',
      description: 'Document to insert',
      showIf: { operation: ['insertOne', 'replaceOne', 'findOneAndReplace'] },
      group: 'document'
    },
    
    documents: {
      type: 'code',
      label: 'Documents (Array)',
      language: 'json',
      placeholder: '[{"name": "John"}, {"name": "Jane"}]',
      description: 'Array of documents to insert',
      showIf: { operation: 'insertMany' },
      group: 'document'
    },
    
    update: {
      type: 'code',
      label: 'Update',
      language: 'json',
      placeholder: '{"$set": {"status": "inactive"}, "$inc": {"views": 1}}',
      description: 'Update operators ($set, $inc, $push, etc.)',
      showIf: { operation: ['updateOne', 'updateMany', 'findOneAndUpdate'] },
      group: 'document'
    },
    
    // Aggregation
    pipeline: {
      type: 'code',
      label: 'Aggregation Pipeline',
      language: 'json',
      placeholder: '[{"$match": {"status": "active"}}, {"$group": {"_id": "$category", "count": {"$sum": 1}}}]',
      description: 'Array of aggregation stages',
      showIf: { operation: 'aggregate' },
      group: 'aggregation'
    },
    
    // Distinct
    distinctField: {
      type: 'string',
      label: 'Field Name',
      placeholder: 'category',
      description: 'Field to get distinct values for',
      showIf: { operation: 'distinct' },
      group: 'query'
    },
    
    // Bulk Write
    bulkOperations: {
      type: 'code',
      label: 'Bulk Operations',
      language: 'json',
      placeholder: '[{"insertOne": {"document": {...}}}, {"updateOne": {"filter": {...}, "update": {...}}}]',
      description: 'Array of bulk write operations',
      showIf: { operation: 'bulkWrite' },
      group: 'bulk'
    },
    
    bulkOrdered: {
      type: 'toggle',
      label: 'Ordered',
      default: true,
      description: 'Execute operations in order (stops on first error)',
      showIf: { operation: 'bulkWrite' },
      group: 'bulk'
    },
    
    // Index Operations
    indexSpec: {
      type: 'code',
      label: 'Index Specification',
      language: 'json',
      placeholder: '{"email": 1}',
      description: 'Fields to index (1 = ascending, -1 = descending)',
      showIf: { operation: 'createIndex' },
      group: 'index'
    },
    
    indexOptions: {
      type: 'code',
      label: 'Index Options',
      language: 'json',
      placeholder: '{"unique": true, "sparse": true}',
      description: 'Index options (unique, sparse, expireAfterSeconds, etc.)',
      showIf: { operation: 'createIndex' },
      group: 'index'
    },
    
    indexName: {
      type: 'string',
      label: 'Index Name',
      placeholder: 'email_1',
      description: 'Name of the index to drop',
      showIf: { operation: 'dropIndex' },
      group: 'index'
    },
    
    // Collection Options
    collectionOptions: {
      type: 'code',
      label: 'Collection Options',
      language: 'json',
      placeholder: '{"capped": true, "size": 1000000}',
      description: 'Options for creating collection',
      showIf: { operation: 'createCollection' },
      group: 'collection'
    },
    
    // Query Options
    projection: {
      type: 'code',
      label: 'Projection',
      language: 'json',
      placeholder: '{"name": 1, "email": 1, "_id": 0}',
      description: 'Fields to include (1) or exclude (0)',
      showIf: { operation: ['find', 'findOne', 'findOneAndUpdate', 'findOneAndReplace', 'findOneAndDelete'] },
      group: 'options'
    },
    
    sort: {
      type: 'code',
      label: 'Sort',
      language: 'json',
      placeholder: '{"createdAt": -1, "name": 1}',
      description: 'Sort order (1 = ascending, -1 = descending)',
      showIf: { operation: ['find', 'findOne', 'findOneAndUpdate', 'findOneAndReplace', 'findOneAndDelete'] },
      group: 'options'
    },
    
    limit: {
      type: 'number',
      label: 'Limit',
      default: 100,
      min: 1,
      max: 10000,
      description: 'Maximum documents to return',
      showIf: { operation: ['find', 'aggregate'] },
      group: 'options'
    },
    
    skip: {
      type: 'number',
      label: 'Skip',
      default: 0,
      min: 0,
      description: 'Number of documents to skip',
      showIf: { operation: ['find', 'aggregate'] },
      group: 'options'
    },
    
    // Update Options
    upsert: {
      type: 'toggle',
      label: 'Upsert',
      default: false,
      description: 'Insert if document not found',
      showIf: { operation: ['updateOne', 'updateMany', 'replaceOne', 'findOneAndUpdate', 'findOneAndReplace'] },
      group: 'updateOptions'
    },
    
    returnDocument: {
      type: 'select',
      label: 'Return Document',
      options: [
        { value: 'before', label: 'Before Update' },
        { value: 'after', label: 'After Update' }
      ],
      default: 'after',
      showIf: { operation: ['findOneAndUpdate', 'findOneAndReplace'] },
      group: 'updateOptions'
    },
    
    arrayFilters: {
      type: 'code',
      label: 'Array Filters',
      language: 'json',
      placeholder: '[{"elem.status": "active"}]',
      description: 'Filters for positional array updates',
      showIf: { operation: ['updateOne', 'updateMany', 'findOneAndUpdate'] },
      group: 'updateOptions'
    },
    
    // Change Stream Options
    watchPipeline: {
      type: 'code',
      label: 'Watch Pipeline',
      language: 'json',
      placeholder: '[{"$match": {"operationType": "insert"}}]',
      description: 'Pipeline to filter change events',
      showIf: { operation: 'watch' },
      group: 'watch'
    },
    
    fullDocument: {
      type: 'select',
      label: 'Full Document',
      options: [
        { value: 'default', label: 'Default' },
        { value: 'updateLookup', label: 'Update Lookup' },
        { value: 'whenAvailable', label: 'When Available' },
        { value: 'required', label: 'Required' }
      ],
      default: 'default',
      showIf: { operation: 'watch' },
      group: 'watch'
    },
    
    // Read/Write Concern
    readPreference: {
      type: 'select',
      label: 'Read Preference',
      options: [
        { value: 'primary', label: 'Primary' },
        { value: 'primaryPreferred', label: 'Primary Preferred' },
        { value: 'secondary', label: 'Secondary' },
        { value: 'secondaryPreferred', label: 'Secondary Preferred' },
        { value: 'nearest', label: 'Nearest' }
      ],
      default: 'primary',
      group: 'advanced'
    },
    
    writeConcern: {
      type: 'select',
      label: 'Write Concern',
      options: [
        { value: '1', label: 'Acknowledged (1)' },
        { value: 'majority', label: 'Majority' },
        { value: '0', label: 'Unacknowledged (0)' }
      ],
      default: '1',
      showIf: { operation: ['insertOne', 'insertMany', 'updateOne', 'updateMany', 'deleteOne', 'deleteMany', 'bulkWrite'] },
      group: 'advanced'
    },
    
    // Collation
    collation: {
      type: 'code',
      label: 'Collation',
      language: 'json',
      placeholder: '{"locale": "en", "strength": 2}',
      description: 'Language-specific string comparison rules',
      group: 'advanced'
    },
    
    // Hint
    hint: {
      type: 'code',
      label: 'Index Hint',
      language: 'json',
      placeholder: '{"email": 1}',
      description: 'Force use of specific index',
      showIf: { operation: ['find', 'findOne', 'updateOne', 'updateMany', 'deleteOne', 'deleteMany', 'aggregate'] },
      group: 'advanced'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'connection', label: 'Connection', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'query', label: 'Query', defaultOpen: true },
    { id: 'document', label: 'Document', defaultOpen: true },
    { id: 'aggregation', label: 'Aggregation', defaultOpen: true },
    { id: 'bulk', label: 'Bulk Operations', defaultOpen: true },
    { id: 'index', label: 'Index', defaultOpen: true },
    { id: 'collection', label: 'Collection', defaultOpen: true },
    { id: 'options', label: 'Query Options', defaultOpen: false },
    { id: 'updateOptions', label: 'Update Options', defaultOpen: false },
    { id: 'watch', label: 'Change Stream', defaultOpen: true },
    { id: 'advanced', label: 'Advanced', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Find Active Users',
      config: {
        operation: 'find',
        query: '{"status": "active"}',
        projection: '{"name": 1, "email": 1}',
        sort: '{"createdAt": -1}',
        limit: 50
      }
    },
    {
      name: 'Aggregation Pipeline',
      config: {
        operation: 'aggregate',
        pipeline: '[{"$match": {"status": "active"}}, {"$group": {"_id": "$category", "count": {"$sum": 1}, "avgPrice": {"$avg": "$price"}}}]'
      }
    },
    {
      name: 'Bulk Insert',
      config: {
        operation: 'bulkWrite',
        bulkOperations: '[{"insertOne": {"document": {"name": "Item 1"}}}, {"insertOne": {"document": {"name": "Item 2"}}}]',
        bulkOrdered: false
      }
    },
    {
      name: 'Create Unique Index',
      config: {
        operation: 'createIndex',
        indexSpec: '{"email": 1}',
        indexOptions: '{"unique": true, "background": true}'
      }
    }
  ]
};

export default mongodbSchema;
