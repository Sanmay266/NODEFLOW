/**
 * Schema Registry
 * Aggregates all node schemas from the nodes directory
 */

// Import all node schemas explicitly (CRA doesn't support import.meta.glob)
import aggregateSchema from './nodes/aggregate';
import airtableSchema from './nodes/airtable';
import codeSchema from './nodes/code';
import discordSchema from './nodes/discord';
import emailTriggerSchema from './nodes/email-trigger';
import errorTriggerSchema from './nodes/error-trigger';
import filterSchema from './nodes/filter';
import githubSchema from './nodes/github';
import gitlabSchema from './nodes/gitlab';
import gmailSchema from './nodes/gmail';
import googleCalendarSchema from './nodes/google-calendar';
import googleDocsSchema from './nodes/google-docs';
import googleDriveSchema from './nodes/google-drive';
import googleSheetsSchema from './nodes/google-sheets';
import googleTasksSchema from './nodes/google-tasks';
import googleContactsSchema from './nodes/google-contacts';
import googleAnalyticsSchema from './nodes/google-analytics';
import httpRequestSchema from './nodes/http-request';
import httpResponseSchema from './nodes/http-response';
import ifElseSchema from './nodes/if-else';
import jsonTransformSchema from './nodes/json-transform';
import loopSchema from './nodes/loop';
import instagramSchema from './nodes/instagram';
import jiraSchema from './nodes/jira';
import linkedinSchema from './nodes/linkedin';
import linearSchema from './nodes/linear';
import hubspotSchema from './nodes/hubspot';
import stripeSchema from './nodes/stripe';
import googleSearchSchema from './nodes/google-search';
import manualTriggerSchema from './nodes/manual-trigger';
import mathSchema from './nodes/math';
import mergeSchema from './nodes/merge';
import mysqlSchema from './nodes/mysql';
import notionSchema from './nodes/notion';
import regexSchema from './nodes/regex';
import scheduleTriggerSchema from './nodes/schedule-trigger';
import setSchema from './nodes/set';
import slackSchema from './nodes/slack';
import retrySchema from './nodes/retry';
import splitSchema from './nodes/split';
import stopSchema from './nodes/stop';
import switchSchema from './nodes/switch';
import telegramSchema from './nodes/telegram';
import waitSchema from './nodes/wait';
import webhookTriggerSchema from './nodes/webhook-trigger';
import whatsappSchema from './nodes/whatsapp';
import mongodbSchema from './nodes/mongodb';
import compressSchema from './nodes/compress';
import dropboxSchema from './nodes/dropbox';
import editImageSchema from './nodes/edit-image';
import qrCodeSchema from './nodes/qr-code';
import compareSchema from './nodes/compare';
import youtubeSchema from './nodes/youtube';
import spotifySchema from './nodes/spotify';
import googleFormsSchema from './nodes/google-forms';
import paypalSchema from './nodes/paypal';
import xSchema from './nodes/x';
import sendgridSchema from './nodes/sendgrid';
import microsoftTeamsSchema from './nodes/microsoft-teams';
import xmlParserSchema from './nodes/xml-parser';
import cryptoSchema from './nodes/crypto';
import dateTimeSchema from './nodes/date-time';
import csvParserSchema from './nodes/csv-parser';
import textTransformSchema from './nodes/text-transform';
import s3Schema from './nodes/s3';
import postgresSchema from './nodes/postgres';

/**
 * Required properties that every node schema must have
 */
const REQUIRED_SCHEMA_PROPERTIES = [
  'type',
  'category',
  'name',
  'description',
  'icon',
  'color',
  'hasErrorPort',
  'configSchema'
];

/**
 * Validates that a schema has all required properties
 * @param {Object} schema - The schema to validate
 * @param {string} name - The schema name for error reporting
 * @returns {boolean} True if valid, false otherwise
 */
function validateSchema(schema, name) {
  if (!schema || typeof schema !== 'object') {
    console.warn(`[Schema Registry] Invalid schema ${name}: not an object`);
    return false;
  }

  const missingProps = REQUIRED_SCHEMA_PROPERTIES.filter(prop => !(prop in schema));

  if (missingProps.length > 0) {
    console.warn(
      `[Schema Registry] Invalid schema ${name}: missing properties [${missingProps.join(', ')}]`
    );
    return false;
  }

  return true;
}

// All imported schemas
const allSchemas = [
  aggregateSchema,
  airtableSchema,
  codeSchema,
  discordSchema,
  emailTriggerSchema,
  errorTriggerSchema,
  filterSchema,
  githubSchema,
  gitlabSchema,
  gmailSchema,
  googleCalendarSchema,
  googleDocsSchema,
  googleDriveSchema,
  googleSheetsSchema,
  googleTasksSchema,
  googleContactsSchema,
  googleAnalyticsSchema,
  googleSearchSchema,
  httpRequestSchema,
  httpResponseSchema,
  ifElseSchema,
  jsonTransformSchema,
  loopSchema,
  instagramSchema,
  jiraSchema,
  linkedinSchema,
  linearSchema,
  hubspotSchema,
  stripeSchema,
  manualTriggerSchema,
  mathSchema,
  mergeSchema,
  mysqlSchema,
  notionSchema,
  regexSchema,
  scheduleTriggerSchema,
  setSchema,
  slackSchema,
  retrySchema,
  splitSchema,
  stopSchema,
  switchSchema,
  telegramSchema,
  waitSchema,
  webhookTriggerSchema,
  whatsappSchema,
  mongodbSchema,
  compressSchema,
  dropboxSchema,
  editImageSchema,
  qrCodeSchema,
  compareSchema,
  youtubeSchema,
  spotifySchema,
  googleFormsSchema,
  paypalSchema,
  xSchema,
  sendgridSchema,
  microsoftTeamsSchema,
  xmlParserSchema,
  cryptoSchema,
  dateTimeSchema,
  csvParserSchema,
  textTransformSchema,
  s3Schema,
  postgresSchema
];

/**
 * Loads all node schemas
 * @returns {Object} Object mapping node types to their schemas
 */
export function loadAllSchemas() {
  const schemas = {};

  for (const schema of allSchemas) {
    try {
      // Validate the schema
      if (!validateSchema(schema, schema?.type || 'unknown')) {
        continue;
      }

      // Check if schema type already exists
      if (schemas[schema.type]) {
        console.warn(
          `[Schema Registry] Duplicate schema type "${schema.type}". Skipping.`
        );
        continue;
      }

      // Add schema to registry
      schemas[schema.type] = schema;
    } catch (error) {
      console.error(`[Schema Registry] Error loading schema:`, error);
    }
  }

  return schemas;
}
