/**
 * AWS S3 Node Schema
 * Interact with AWS S3 compatible storage
 */

export default {
  type: 'aws-s3',
  category: 'integrations',
  name: 'AWS S3',
  description: 'Manage S3 buckets and files',
  icon: '🪣',
  color: '#FF9900',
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
    operation: {
      type: 'select',
      label: 'Operation',
      default: 'listObjects',
      required: true,
      options: [
        { value: 'listObjects', label: 'List Objects' },
        { value: 'getObject', label: 'Get Object (Download)' },
        { value: 'putObject', label: 'Put Object (Upload)' },
        { value: 'deleteObject', label: 'Delete Object' }
      ]
    },

    bucket: {
      type: 'string',
      label: 'Bucket Name',
      required: true,
      placeholder: 'my-bucket',
      description: 'S3 bucket name'
    },

    key: {
      type: 'string',
      label: 'File Key / Prefix',
      placeholder: 'folder/file.txt',
      description: 'File path or folder prefix',
      showIf: { operation: ['getObject', 'putObject', 'deleteObject', 'listObjects'] }
    },

    region: {
      type: 'select',
      label: 'AWS Region',
      default: 'us-east-1',
      options: [
        { value: 'us-east-1', label: 'US East (N. Virginia)' },
        { value: 'us-east-2', label: 'US East (Ohio)' },
        { value: 'us-west-1', label: 'US West (N. California)' },
        { value: 'us-west-2', label: 'US West (Oregon)' },
        { value: 'eu-west-1', label: 'EU (Ireland)' },
        { value: 'eu-west-2', label: 'EU (London)' },
        { value: 'eu-central-1', label: 'EU (Frankfurt)' },
        { value: 'ap-south-1', label: 'Asia Pacific (Mumbai)' },
        { value: 'ap-southeast-1', label: 'Asia Pacific (Singapore)' },
        { value: 'ap-southeast-2', label: 'Asia Pacific (Sydney)' },
        { value: 'ap-northeast-1', label: 'Asia Pacific (Tokyo)' }
      ]
    }
  },

  credentials: {
    type: 'aws',
    fields: [
      {
        name: 'accessKeyId',
        type: 'string',
        label: 'Access Key ID',
        required: true,
        placeholder: 'AKIAIOSFODNN7EXAMPLE'
      },
      {
        name: 'secretAccessKey',
        type: 'password',
        label: 'Secret Access Key',
        required: true,
        placeholder: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY'
      },
      {
        name: 'region',
        type: 'string',
        label: 'Default Region',
        default: 'us-east-1',
        placeholder: 'us-east-1'
      }
    ]
  }
};
