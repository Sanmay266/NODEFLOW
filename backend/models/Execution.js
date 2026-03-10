const supabase = require('../config/supabase');

class Execution {
  constructor(data) {
    this.id = data.id;
    this.workflow_id = data.workflow_id;
    this.status = data.status;
    this.logs = typeof data.logs === 'string' ? JSON.parse(data.logs) : data.logs || [];
    this.started_at = data.started_at;
    this.completed_at = data.completed_at;
    this.workflow_name = data.workflow_name; // Optional join field
  }

  static async findByWorkflowId(workflowId) {
    const { data, error } = await supabase
      .from('executions')
      .select('*')
      .eq('workflow_id', workflowId)
      .order('started_at', { ascending: false });

    if (error) {
      console.error('Execution.findByWorkflowId error:', error);
      return [];
    }

    return data.map(row => new Execution(row));
  }

  static async findByUserId(userId) {
    // Join with workflows to filter by user_id and get workflow name
    const { data, error } = await supabase
      .from('executions')
      .select(`
        *,
        workflows!inner (
          name,
          user_id
        )
      `)
      .eq('workflows.user_id', userId)
      .order('started_at', { ascending: false });

    if (error) {
      console.error('Execution.findByUserId error:', error);
      return [];
    }

    return data.map(row => {
      const execution = new Execution(row);
      // Flatten joined data
      if (row.workflows) {
        execution.workflow_name = row.workflows.name;
      }
      return execution;
    });
  }

  static async findById(id, userId = null) {
    let query = supabase
      .from('executions')
      .select(`
        *,
        workflows (
          name,
          user_id
        )
      `)
      .eq('id', id);

    if (userId) {
      // If userId is provided, ensure the workflow belongs to the user
      // Note: !inner join enforces the filter on the joined table
      query = supabase
        .from('executions')
        .select(`
          *,
          workflows!inner (
            name,
            user_id
          )
        `)
        .eq('id', id)
        .eq('workflows.user_id', userId);
    }

    const { data, error } = await query.single();

    if (error && error.code !== 'PGRST116') { // PGRST116 means no rows found, which is handled by returning null
      console.error('Execution.findById error:', error);
    }

    if (data) {
      const execution = new Execution(data);
      if (data.workflows) {
        execution.workflow_name = data.workflows.name;
      }
      return execution;
    }
    return null;
  }

  static async create(executionData) {
    const { id, workflow_id, status } = executionData;

    try {
      const { data, error } = await supabase
        .from('executions')
        .insert([{
          id,
          workflow_id,
          status: status || 'running',
        }])
        .select()
        .single();

      if (error) {
        throw error;
      }

      return new Execution({
        ...data,
        logs: [],
      });
    } catch (error) {
      console.warn('Execution.create: DB write failed', error.message);
      throw error;
    }
  }

  async save() {
    try {
      const { error } = await supabase
        .from('executions')
        .update({
          status: this.status,
          logs: this.logs, // Supabase handles JSONB automatically
          completed_at: this.completed_at,
        })
        .eq('id', this.id);

      if (error) {
        throw error;
      }
      return true;
    } catch (error) {
      console.warn('Execution.save: DB update failed', error.message);
      return false;
    }
  }

  async complete(status, logs) {
    this.status = status;
    this.logs = logs || this.logs;
    this.completed_at = new Date().toISOString();
    return this.save();
  }

  async delete() {
    const { error } = await supabase
      .from('executions')
      .delete()
      .eq('id', this.id);

    if (error) {
      console.error('Execution.delete error:', error);
      return false;
    }
    return true;
  }

  toJSON() {
    return {
      id: this.id,
      workflow_id: this.workflow_id,
      status: this.status,
      logs: this.logs,
      started_at: this.started_at,
      completed_at: this.completed_at,
      workflow_name: this.workflow_name,
    };
  }
}

module.exports = Execution;