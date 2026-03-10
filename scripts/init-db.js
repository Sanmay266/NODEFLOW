const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Database initialization script
class DatabaseInitializer {
  constructor() {
    this.dbPath = process.env.DATABASE_PATH || 'workflows.db';
  }

  async initialize() {
    console.log('🗄️  Initializing NodeFlow database...');
    
    try {
      // Create logs directory if it doesn't exist
      const logsDir = path.dirname(process.env.LOG_FILE || 'logs/nodeflow.log');
      if (!fs.existsSync(logsDir)) {
        fs.mkdirSync(logsDir, { recursive: true });
        console.log(`📁 Created logs directory: ${logsDir}`);
      }

      // Initialize database
      const db = new sqlite3.Database(this.dbPath);
      
      await this.createTables(db);
      await this.seedData(db);
      
      db.close();
      console.log('✅ Database initialization completed successfully!');
      console.log(`📍 Database location: ${path.resolve(this.dbPath)}`);
      
    } catch (error) {
      console.error('❌ Database initialization failed:', error);
      process.exit(1);
    }
  }

  createTables(db) {
    return new Promise((resolve, reject) => {
      const tables = [
        // Users table
        `CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          password TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        
        // Workflows table
        `CREATE TABLE IF NOT EXISTS workflows (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          nodes TEXT DEFAULT '[]',
          connections TEXT DEFAULT '[]',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        )`,
        
        // Executions table
        `CREATE TABLE IF NOT EXISTS executions (
          id TEXT PRIMARY KEY,
          workflow_id TEXT NOT NULL,
          status TEXT DEFAULT 'running',
          logs TEXT DEFAULT '[]',
          started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          completed_at DATETIME,
          FOREIGN KEY (workflow_id) REFERENCES workflows (id) ON DELETE CASCADE
        )`,
        
        // Workflow templates table
        `CREATE TABLE IF NOT EXISTS workflow_templates (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          category TEXT DEFAULT 'general',
          nodes TEXT DEFAULT '[]',
          connections TEXT DEFAULT '[]',
          is_public BOOLEAN DEFAULT 1,
          created_by TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
        )`,
        
        // API keys table for integrations
        `CREATE TABLE IF NOT EXISTS api_keys (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          key_hash TEXT NOT NULL,
          permissions TEXT DEFAULT '["read"]',
          last_used DATETIME,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          expires_at DATETIME,
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        )`,
        
        // Workflow schedules table
        `CREATE TABLE IF NOT EXISTS workflow_schedules (
          id TEXT PRIMARY KEY,
          workflow_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          cron_expression TEXT NOT NULL,
          timezone TEXT DEFAULT 'UTC',
          is_active BOOLEAN DEFAULT 1,
          max_executions INTEGER,
          execution_count INTEGER DEFAULT 0,
          last_execution DATETIME,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (workflow_id) REFERENCES workflows (id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        )`
      ];

      let completed = 0;
      tables.forEach((sql, index) => {
        db.run(sql, (err) => {
          if (err) {
            console.error(`Error creating table ${index + 1}:`, err);
            reject(err);
            return;
          }
          completed++;
          if (completed === tables.length) {
            console.log(`✅ Created ${tables.length} database tables`);
            resolve();
          }
        });
      });
    });
  }

  seedData(db) {
    return new Promise((resolve, reject) => {
      // Insert sample workflow templates
      const templates = [
        {
          id: 'template-http-log',
          name: 'HTTP Request Logger',
          description: 'Fetch data from an API and log the response',
          category: 'api',
          nodes: JSON.stringify([
            {
              id: 'http1',
              type: 'http',
              config: {
                url: 'https://jsonplaceholder.typicode.com/posts/1',
                method: 'GET'
              },
              position: { x: 100, y: 100 }
            },
            {
              id: 'log1',
              type: 'log',
              config: {
                message: 'API Response received',
                level: 'info'
              },
              position: { x: 300, y: 100 }
            }
          ]),
          connections: JSON.stringify([
            { source: 'http1', target: 'log1' }
          ])
        },
        {
          id: 'template-data-transform',
          name: 'Data Transformation Pipeline',
          description: 'Transform and process data through multiple steps',
          category: 'data',
          nodes: JSON.stringify([
            {
              id: 'http1',
              type: 'http',
              config: {
                url: 'https://jsonplaceholder.typicode.com/users',
                method: 'GET'
              },
              position: { x: 50, y: 100 }
            },
            {
              id: 'transform1',
              type: 'transform',
              config: {
                code: '(inputs) => inputs.data.map(user => ({ id: user.id, name: user.name, email: user.email }))'
              },
              position: { x: 250, y: 100 }
            },
            {
              id: 'log1',
              type: 'log',
              config: {
                message: 'Processed user data',
                level: 'info'
              },
              position: { x: 450, y: 100 }
            }
          ]),
          connections: JSON.stringify([
            { source: 'http1', target: 'transform1' },
            { source: 'transform1', target: 'log1' }
          ])
        }
      ];

      let completed = 0;
      templates.forEach((template) => {
        db.run(
          'INSERT OR IGNORE INTO workflow_templates (id, name, description, category, nodes, connections) VALUES (?, ?, ?, ?, ?, ?)',
          [template.id, template.name, template.description, template.category, template.nodes, template.connections],
          (err) => {
            if (err) {
              console.error('Error inserting template:', err);
              reject(err);
              return;
            }
            completed++;
            if (completed === templates.length) {
              console.log(`✅ Seeded ${templates.length} workflow templates`);
              resolve();
            }
          }
        );
      });
    });
  }
}

// Run initialization if called directly
if (require.main === module) {
  const initializer = new DatabaseInitializer();
  initializer.initialize();
}

module.exports = DatabaseInitializer;
