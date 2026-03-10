/**
 * S3 Node
 * Interact with AWS S3 compatible storage
 */

const ActionNode = require('../ActionNode');

// Dynamic import for aws-sdk
let AWS;
try {
    AWS = require('aws-sdk');
} catch (e) {
    // Will be handled in execution
}

class S3Node extends ActionNode {
    constructor(id, type, config = {}) {
        super(id, type, config);
        this.region = config.region || 'us-east-1';
        this.bucket = config.bucket || '';
        this.operation = config.operation || 'listObjects';
        this.key = config.key || '';

        // Stats
        this.opsCount = 0;
    }

    async performExecution(inputs, context) {
        const inputData = this.extractInputData(inputs);

        // Credentials
        const credentials = context.getNodeCredentials?.(this.id);
        const accessKeyId = credentials?.data?.accessKeyId || this.config.accessKeyId;
        const secretAccessKey = credentials?.data?.secretAccessKey || this.config.secretAccessKey;
        let region = this.region;

        if (credentials?.data?.region) region = credentials.data.region;

        if (!accessKeyId || !secretAccessKey) {
            throw new Error('AWS credentials required');
        }

        if (!AWS) {
            try {
                AWS = require('aws-sdk');
            } catch (e) {
                throw new Error('aws-sdk module is not installed. Please install it with: npm install aws-sdk');
            }
        }

        const s3 = new AWS.S3({
            accessKeyId,
            secretAccessKey,
            region,
        });

        const bucket = this.processTemplate(this.bucket || inputData.bucket, inputs, context);
        const key = this.processTemplate(this.key || inputData.key, inputs, context);

        if (!bucket) throw new Error('Bucket name is required');

        try {
            let result;
            const c = this.config;

            switch (this.operation) {
                case 'listObjects':
                    result = await s3.listObjectsV2({
                        Bucket: bucket, Prefix: key || undefined,
                        MaxKeys: c.maxKeys || 1000, Delimiter: c.delimiter || undefined,
                        ContinuationToken: c.continuationToken || undefined,
                    }).promise();
                    break;
                case 'getObject':
                    if (!key) throw new Error('Key is required for getObject');
                    const data = await s3.getObject({ Bucket: bucket, Key: key }).promise();
                    result = {
                        ...data,
                        Body: data.Body ? data.Body.toString('utf-8') : null,
                    };
                    break;
                case 'putObject': {
                    if (!key) throw new Error('Key is required for putObject');
                    const content = inputData.content || inputData.data || c.content;
                    if (!content) throw new Error('Content is required for putObject');
                    const params = {
                        Bucket: bucket, Key: key,
                        Body: typeof content === 'object' ? JSON.stringify(content) : String(content),
                    };
                    if (c.contentType) params.ContentType = c.contentType;
                    if (c.acl) params.ACL = c.acl;
                    if (c.storageClass) params.StorageClass = c.storageClass;
                    if (c.metadata) {
                        try { params.Metadata = JSON.parse(c.metadata); } catch (e) { /* skip */ }
                    }
                    result = await s3.putObject(params).promise();
                    break;
                }
                case 'deleteObject':
                    if (!key) throw new Error('Key is required for deleteObject');
                    result = await s3.deleteObject({ Bucket: bucket, Key: key }).promise();
                    break;
                case 'copyObject': {
                    if (!key) throw new Error('Source key is required for copyObject');
                    const destBucket = c.destinationBucket || bucket;
                    const destKey = c.destinationKey;
                    if (!destKey) throw new Error('Destination key is required for copyObject');
                    result = await s3.copyObject({
                        Bucket: destBucket, Key: destKey,
                        CopySource: `${bucket}/${key}`,
                    }).promise();
                    break;
                }
                case 'headObject':
                    if (!key) throw new Error('Key is required for headObject');
                    result = await s3.headObject({ Bucket: bucket, Key: key }).promise();
                    break;
                case 'createBucket':
                    result = await s3.createBucket({
                        Bucket: bucket,
                        CreateBucketConfiguration: region !== 'us-east-1' ? { LocationConstraint: region } : undefined,
                    }).promise();
                    break;
                case 'listBuckets':
                    result = await s3.listBuckets().promise();
                    break;
                case 'deleteBucket':
                    result = await s3.deleteBucket({ Bucket: bucket }).promise();
                    break;
                case 'getSignedUrl': {
                    if (!key) throw new Error('Key is required for getSignedUrl');
                    const urlOperation = c.signedUrlOperation || 'getObject';
                    const expires = parseInt(c.signedUrlExpires) || 3600;
                    const url = s3.getSignedUrl(urlOperation, { Bucket: bucket, Key: key, Expires: expires });
                    result = { url, expires };
                    break;
                }
                case 'deleteObjects': {
                    const keys = c.keys ? JSON.parse(c.keys) : (key ? key.split(',').map(k => k.trim()) : []);
                    if (!keys.length) throw new Error('Keys are required for deleteObjects');
                    result = await s3.deleteObjects({
                        Bucket: bucket,
                        Delete: { Objects: keys.map(k => ({ Key: k })) },
                    }).promise();
                    break;
                }
                default:
                    throw new Error(`Unknown operation: ${this.operation}`);
            }

            this.opsCount++;

            return {
                success: true,
                operation: this.operation,
                bucket,
                key,
                data: result,
            };

        } catch (error) {
            this.logger.error('S3 operation failed', error);
            throw new Error(`S3 ${this.operation} failed: ${error.message}`);
        }
    }

    getNodeMetadata() {
        return {
            ...super.getNodeMetadata(),
            name: 'AWS S3',
            description: 'S3: list, get, put, delete, copy, head, buckets, signed URLs',
            icon: '🪣',
            color: '#FF9900',
            category: 'integrations',
            credentials: { required: true, type: 'aws' },
        };
    }
}

module.exports = S3Node;
