/**
 * MongoDB Node
 * Execute operations against a MongoDB database
 */

const ActionNode = require('../ActionNode');

// Dynamic import for mongodb
let MongoClient;
try {
  const mongodb = require('mongodb');
  MongoClient = mongodb.MongoClient;
} catch (e) {
  // Will be handled in execution
}

class MongoDBNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.connectionString = config.connectionString || '';
    this.database = config.database || '';
    this.collection = config.collection || '';
    this.operation = config.operation || 'find';
    this.query = config.query || '{}';
    this.document = config.document || '{}';
    this.options = config.options || '{}';

    // Statistics
    this.opsCount = 0;
    this.opsSuccessful = 0;
    this.opsFailed = 0;
  }

  async performExecution(inputs, context) {

    const inputData = this.extractInputData(inputs);

    // Get credentials
    let connectionString = this.connectionString;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data?.connectionString) {
      connectionString = credentials.data.connectionString;
    }

    if (!connectionString) {
      throw new Error('MongoDB connection string is required');
    }

    if (!MongoClient) {
      try {
        const mongodb = require('mongodb');
        MongoClient = mongodb.MongoClient;
      } catch (e) {
        throw new Error('mongodb module is not installed. Please install it with: npm install mongodb');
      }
    }

    // Process templates
    const database = this.processTemplate(this.database || inputData.database, inputs, context);
    const collection = this.processTemplate(this.collection || inputData.collection, inputs, context);

    if (!database) throw new Error('Database name is required');
    if (!collection) throw new Error('Collection name is required');

    // Parse JSON configs
    let query, document, options;
    try {
      query = JSON.parse(this.processTemplate(this.query, inputs, context) || '{}');
    } catch (e) {
      throw new Error(`Invalid query JSON: ${e.message}`);
    }
    try {
      document = JSON.parse(this.processTemplate(this.document, inputs, context) || '{}');
    } catch (e) {
      throw new Error(`Invalid document JSON: ${e.message}`);
    }
    try {
      options = JSON.parse(this.processTemplate(this.options, inputs, context) || '{}');
    } catch (e) {
      throw new Error(`Invalid options JSON: ${e.message}`);
    }

    // Connect to MongoDB
    const client = new MongoClient(connectionString);

    try {
      await client.connect();
      const db = client.db(database);
      const coll = db.collection(collection);

      let result;

      switch (this.operation) {
        case 'find':
          const cursor = coll.find(query, options);
          result = await cursor.toArray();
          break;

        case 'findOne':
          result = await coll.findOne(query, options);
          break;

        case 'insertOne':
          result = await coll.insertOne(document, options);
          break;

        case 'insertMany':
          const docs = Array.isArray(document) ? document : [document];
          result = await coll.insertMany(docs, options);
          break;

        case 'updateOne':
          result = await coll.updateOne(query, document, options);
          break;

        case 'updateMany':
          result = await coll.updateMany(query, document, options);
          break;

        case 'deleteOne':
          result = await coll.deleteOne(query, options);
          break;

        case 'deleteMany':
          result = await coll.deleteMany(query, options);
          break;

        case 'aggregate':
          const pipeline = Array.isArray(query) ? query : [query];
          result = await coll.aggregate(pipeline, options).toArray();
          break;

        case 'countDocuments':
          result = { count: await coll.countDocuments(query, options) };
          break;

        default:
          throw new Error(`Unknown operation: ${this.operation}`);
      }

      this.opsCount++;
      this.opsSuccessful++;

      return {
        success: true,
        operation: this.operation,
        database,
        collection,
        data: result,
      };

    } catch (error) {
      this.opsCount++;
      this.opsFailed++;
      this.logger.error('MongoDB operation failed', error);
      throw new Error(`MongoDB ${this.operation} failed: ${error.message}`);
    } finally {
      await client.close();
    }
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'MongoDB',
      description: 'Execute MongoDB operations',
      icon: '🍃',
      color: '#47A248',
      category: 'integrations',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      configSchema: {
        credentialId: {
          type: 'credential',
          credentialType: 'mongodb',
          label: 'Connect Credential',
          description: 'Select your saved mongodb credential',
          required: false
        },
        connectionString: {
          type: 'password',
          label: 'Connection String',
          required: true,
          placeholder: 'mongodb://localhost:27017',
        },
        database: {
          type: 'string',
          label: 'Database',
          required: true,
          placeholder: 'mydb',
        },
        collection: {
          type: 'string',
          label: 'Collection',
          required: true,
          placeholder: 'users',
        },
        operation: {
          type: 'select',
          label: 'Operation',
          options: [
            { value: 'find', label: 'Find (query multiple)' },
            { value: 'findOne', label: 'Find One' },
            { value: 'insertOne', label: 'Insert One' },
            { value: 'insertMany', label: 'Insert Many' },
            { value: 'updateOne', label: 'Update One' },
            { value: 'updateMany', label: 'Update Many' },
            { value: 'deleteOne', label: 'Delete One' },
            { value: 'deleteMany', label: 'Delete Many' },
            { value: 'aggregate', label: 'Aggregate Pipeline' },
            { value: 'countDocuments', label: 'Count Documents' },
          ],
          default: 'find',
        },
        query: {
          type: 'json',
          label: 'Query / Filter',
          placeholder: '{"status": "active"}',
          description: 'MongoDB query filter. For aggregate, use pipeline array.',
        },
        document: {
          type: 'json',
          label: 'Document / Update',
          placeholder: '{"$set": {"status": "inactive"}}',
          description: 'Document for insert or update operation',
          showIf: { operation: ['insertOne', 'insertMany', 'updateOne', 'updateMany'] },
        },
        options: {
          type: 'json',
          label: 'Options',
          placeholder: '{"limit": 100, "sort": {"createdAt": -1}}',
          description: 'Additional MongoDB options',
        },
      },
    };
  }
}

module.exports = MongoDBNode;
