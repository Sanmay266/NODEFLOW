const express = require('express');
const { v4: uuidv4, v5: uuidv5 } = require('uuid');

// A constant namespace for generating deterministic UUIDs from template slugs
const NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

// Helper to get valid UUID from ID parameter
const getValidId = (id) => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id) ? id : uuidv5(id, NAMESPACE);
};
const { authenticateToken, validate, validationRules } = require('../middleware');
const supabase = require('../config/supabase');
const logger = require('../utils/logger');

const router = express.Router();

/**
 * @swagger
 * /templates:
 *   get:
 *     summary: Get workflow templates
 *     tags: [Templates]
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by category
 *       - in: query
 *         name: public
 *         schema:
 *           type: boolean
 *         description: Filter public templates
 *     responses:
 *       200:
 *         description: List of workflow templates
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/WorkflowTemplate'
 */
router.get('/', async (req, res) => {
  try {
    const { category, public: isPublic } = req.query;

    let query = supabase
      .from('workflow_templates')
      .select('*')
      .order('created_at', { ascending: false });

    if (category) {
      query = query.eq('category', category);
    }

    if (isPublic !== undefined) {
      query = query.eq('is_public', isPublic === 'true');
    }

    const { data: templates, error } = await query;

    if (error) {
      console.error('Supabase error:', error);
      throw error;
    }

    // Parse JSON fields
    const formattedTemplates = templates.map(t => ({
      ...t,
      estimatedTime: t.estimated_time,
      useCases: typeof t.use_cases === 'string' ? JSON.parse(t.use_cases) : t.use_cases || [],
      tags: typeof t.tags === 'string' ? JSON.parse(t.tags) : t.tags || [],
      features: typeof t.features === 'string' ? JSON.parse(t.features) : t.features || [],
      nodes: typeof t.nodes === 'string' ? JSON.parse(t.nodes) : t.nodes || [],
      connections: typeof t.connections === 'string' ? JSON.parse(t.connections) : t.connections || [],
      is_public: Boolean(t.is_public),
    }));

    res.json({ templates: formattedTemplates });
  } catch (error) {
    console.error('Error fetching templates:', error);
    res.status(500).json({ error: 'Failed to fetch templates' });
  }
});

/**
 * @swagger
 * /templates/{id}:
 *   get:
 *     summary: Get template by ID
 *     tags: [Templates]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Template details
 *       404:
 *         description: Template not found
 */
router.get('/:id', async (req, res) => {
  try {
    const validId = getValidId(req.params.id);

    const { data: template, error } = await supabase
      .from('workflow_templates')
      .select('*')
      .eq('id', validId)
      .single();

    if (error || !template) {
      return res.status(404).json({ error: 'Template not found' });
    }

    const formattedTemplate = {
      ...template,
      estimatedTime: template.estimated_time,
      useCases: typeof template.use_cases === 'string' ? JSON.parse(template.use_cases) : template.use_cases || [],
      tags: typeof template.tags === 'string' ? JSON.parse(template.tags) : template.tags || [],
      features: typeof template.features === 'string' ? JSON.parse(template.features) : template.features || [],
      nodes: typeof template.nodes === 'string' ? JSON.parse(template.nodes) : template.nodes || [],
      connections: typeof template.connections === 'string' ? JSON.parse(template.connections) : template.connections || [],
      is_public: Boolean(template.is_public),
    };

    res.json(formattedTemplate);
  } catch (error) {
    console.error('Error fetching template:', error);
    res.status(500).json({ error: 'Failed to fetch template' });
  }
});

/**
 * @swagger
 * /templates:
 *   post:
 *     summary: Create workflow template
 *     tags: [Templates]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - nodes
 *               - connections
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               category:
 *                 type: string
 *               nodes:
 *                 type: array
 *               connections:
 *                 type: array
 *               is_public:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Template created successfully
 *       400:
 *         description: Validation error
 */
router.post('/',
  authenticateToken,
  [
    ...validationRules.workflowCreation.slice(0, -1), // Remove the 'validate' from the end
    validationRules.body('category').optional().trim().isLength({ max: 50 }),
    validationRules.body('is_public').optional().isBoolean(),
    validate, // Add 'validate' back at the end
  ],
  async (req, res) => {
    try {
      const { name, description, category = 'general', nodes, connections, is_public = false } = req.body;
      const templateId = uuidv4();

      const newTemplate = {
        id: templateId,
        name,
        description: description || '',
        category,
        nodes: nodes || [],
        connections: connections || [],
        is_public,
        created_by: req.user.id,
        created_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('workflow_templates')
        .insert([newTemplate]);

      if (error) throw error;

      res.status(201).json(newTemplate);
    } catch (error) {
      console.error('Error creating template:', error);
      res.status(500).json({ error: 'Failed to create template' });
    }
  },
);

/**
 * @swagger
 * /templates/{id}/use:
 *   post:
 *     summary: Create workflow from template
 *     tags: [Templates]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Workflow created from template
 *       404:
 *         description: Template not found
 */
router.post('/:id/use',
  authenticateToken,
  [
    validationRules.param('id').isString().withMessage('Invalid template ID format'),
    validationRules.body('name').optional().trim().isLength({ min: 1, max: 255 }),
    validationRules.body('description').optional().trim().isLength({ max: 1000 }),
    validate,
  ],
  async (req, res) => {
    try {
      const { name, description } = req.body;
      const workflowId = uuidv4();

      const validId = getValidId(req.params.id);

      // Check DB
      const { data: template, error: fetchError } = await supabase
        .from('workflow_templates')
        .select('*')
        .eq('id', validId)
        .single();

      if (fetchError || !template) {
        return res.status(404).json({ error: 'Template not found' });
      }

      // Create workflow
      const { data: workflow, error: createError } = await supabase
        .from('workflows')
        .insert([{
          id: workflowId,
          user_id: req.user.id,
          name: name || `${template.name} (Copy)`,
          description: description || template.description,
          nodes: typeof template.nodes === 'string' ? JSON.parse(template.nodes) : template.nodes,
          connections: typeof template.connections === 'string' ? JSON.parse(template.connections) : template.connections,
        }])
        .select()
        .single();

      if (createError) throw createError;

      res.status(201).json(workflow);
    } catch (error) {
      console.error('Error creating workflow from template:', error);
      res.status(500).json({ error: 'Failed to create workflow from template' });
    }
  },
);

module.exports = router;
