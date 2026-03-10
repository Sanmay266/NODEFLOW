/**
 * WebhookVerificationService - Verify webhook signatures from various providers
 * Supports GitHub, Stripe, Slack, Discord, and custom HMAC signatures
 */

const crypto = require('crypto');
const { SecureLogger } = require('../utils/securityUtils');

class WebhookVerificationService {
  constructor() {
    this.logger = new SecureLogger('WebhookVerification');
    
    // Provider-specific verifiers
    this.verifiers = {
      github: this.verifyGitHub.bind(this),
      stripe: this.verifyStripe.bind(this),
      slack: this.verifySlack.bind(this),
      discord: this.verifyDiscord.bind(this),
      shopify: this.verifyShopify.bind(this),
      twilio: this.verifyTwilio.bind(this),
      sendgrid: this.verifySendGrid.bind(this),
      custom: this.verifyCustomHMAC.bind(this),
    };
    
    this.logger.log('WebhookVerificationService initialized');
  }

  /**
   * Verify webhook signature based on provider
   */
  async verify(provider, payload, headers, secret, options = {}) {
    const verifier = this.verifiers[provider.toLowerCase()];
    
    if (!verifier) {
      throw new Error(`Unknown webhook provider: ${provider}`);
    }
    
    try {
      const isValid = await verifier(payload, headers, secret, options);
      
      this.logger.log('Webhook verification', {
        provider,
        valid: isValid,
      });
      
      return isValid;
    } catch (error) {
      this.logger.error('Webhook verification failed', {
        provider,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * GitHub webhook verification (HMAC-SHA256)
   * Header: X-Hub-Signature-256
   */
  verifyGitHub(payload, headers, secret) {
    const signature = headers['x-hub-signature-256'] || headers['X-Hub-Signature-256'];
    
    if (!signature) {
      throw new Error('Missing X-Hub-Signature-256 header');
    }
    
    const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const expectedSignature = 'sha256=' + crypto
      .createHmac('sha256', secret)
      .update(payloadString)
      .digest('hex');
    
    return this.secureCompare(signature, expectedSignature);
  }

  /**
   * Stripe webhook verification
   * Header: Stripe-Signature
   */
  verifyStripe(payload, headers, secret, options = {}) {
    const signature = headers['stripe-signature'] || headers['Stripe-Signature'];
    
    if (!signature) {
      throw new Error('Missing Stripe-Signature header');
    }
    
    // Parse Stripe signature header
    const elements = signature.split(',').reduce((acc, part) => {
      const [key, value] = part.split('=');
      acc[key] = value;
      return acc;
    }, {});
    
    const timestamp = elements.t;
    const v1Signature = elements.v1;
    
    if (!timestamp || !v1Signature) {
      throw new Error('Invalid Stripe-Signature format');
    }
    
    // Check timestamp tolerance (default 5 minutes)
    const tolerance = options.tolerance || 300;
    const timestampAge = Math.floor(Date.now() / 1000) - parseInt(timestamp);
    
    if (timestampAge > tolerance) {
      throw new Error('Webhook timestamp too old');
    }
    
    // Compute expected signature
    const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const signedPayload = `${timestamp}.${payloadString}`;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(signedPayload)
      .digest('hex');
    
    return this.secureCompare(v1Signature, expectedSignature);
  }

  /**
   * Slack webhook verification
   * Headers: X-Slack-Signature, X-Slack-Request-Timestamp
   */
  verifySlack(payload, headers, secret, options = {}) {
    const signature = headers['x-slack-signature'] || headers['X-Slack-Signature'];
    const timestamp = headers['x-slack-request-timestamp'] || headers['X-Slack-Request-Timestamp'];
    
    if (!signature || !timestamp) {
      throw new Error('Missing Slack signature headers');
    }
    
    // Check timestamp (within 5 minutes)
    const tolerance = options.tolerance || 300;
    const timestampAge = Math.floor(Date.now() / 1000) - parseInt(timestamp);
    
    if (timestampAge > tolerance) {
      throw new Error('Slack request timestamp too old');
    }
    
    // Compute expected signature
    const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const sigBasestring = `v0:${timestamp}:${payloadString}`;
    const expectedSignature = 'v0=' + crypto
      .createHmac('sha256', secret)
      .update(sigBasestring)
      .digest('hex');
    
    return this.secureCompare(signature, expectedSignature);
  }

  /**
   * Discord webhook verification (Ed25519)
   * Headers: X-Signature-Ed25519, X-Signature-Timestamp
   */
  verifyDiscord(payload, headers, publicKey) {
    const signature = headers['x-signature-ed25519'] || headers['X-Signature-Ed25519'];
    const timestamp = headers['x-signature-timestamp'] || headers['X-Signature-Timestamp'];
    
    if (!signature || !timestamp) {
      throw new Error('Missing Discord signature headers');
    }
    
    try {
      const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
      const message = timestamp + payloadString;
      
      // Discord uses Ed25519, which requires the tweetnacl library
      // For simplicity, we'll use a basic verification approach
      // In production, use tweetnacl or similar
      const isValid = crypto.verify(
        null,
        Buffer.from(message),
        {
          key: Buffer.from(publicKey, 'hex'),
          format: 'der',
          type: 'spki',
        },
        Buffer.from(signature, 'hex'),
      );
      
      return isValid;
    } catch (error) {
      // Ed25519 verification requires specific crypto support
      this.logger.warn('Discord verification requires Ed25519 support', error);
      throw new Error('Discord verification not fully supported - install tweetnacl');
    }
  }

  /**
   * Shopify webhook verification (HMAC-SHA256, Base64)
   * Header: X-Shopify-Hmac-Sha256
   */
  verifyShopify(payload, headers, secret) {
    const signature = headers['x-shopify-hmac-sha256'] || headers['X-Shopify-Hmac-Sha256'];
    
    if (!signature) {
      throw new Error('Missing X-Shopify-Hmac-Sha256 header');
    }
    
    const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(payloadString)
      .digest('base64');
    
    return this.secureCompare(signature, expectedSignature);
  }

  /**
   * Twilio webhook verification
   * Uses request URL + sorted params
   */
  verifyTwilio(payload, headers, authToken, options = {}) {
    const signature = headers['x-twilio-signature'] || headers['X-Twilio-Signature'];
    const url = options.url;
    
    if (!signature) {
      throw new Error('Missing X-Twilio-Signature header');
    }
    
    if (!url) {
      throw new Error('URL required for Twilio verification');
    }
    
    // Build string to sign: URL + sorted POST params
    let dataString = url;
    
    if (payload && typeof payload === 'object') {
      const sortedKeys = Object.keys(payload).sort();
      for (const key of sortedKeys) {
        dataString += key + payload[key];
      }
    }
    
    const expectedSignature = crypto
      .createHmac('sha1', authToken)
      .update(dataString)
      .digest('base64');
    
    return this.secureCompare(signature, expectedSignature);
  }

  /**
   * SendGrid webhook verification (ECDSA)
   * Headers: X-Twilio-Email-Event-Webhook-Signature, X-Twilio-Email-Event-Webhook-Timestamp
   */
  verifySendGrid(payload, headers, verificationKey, options = {}) {
    const signature = headers['x-twilio-email-event-webhook-signature'];
    const timestamp = headers['x-twilio-email-event-webhook-timestamp'];
    
    if (!signature || !timestamp) {
      throw new Error('Missing SendGrid signature headers');
    }
    
    const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const signedPayload = timestamp + payloadString;
    
    try {
      const isValid = crypto.verify(
        'sha256',
        Buffer.from(signedPayload),
        verificationKey,
        Buffer.from(signature, 'base64'),
      );
      return isValid;
    } catch (error) {
      this.logger.warn('SendGrid verification failed', error);
      return false;
    }
  }

  /**
   * Custom HMAC verification
   * Configurable algorithm and header
   */
  verifyCustomHMAC(payload, headers, secret, options = {}) {
    const {
      algorithm = 'sha256',
      headerName = 'x-signature',
      encoding = 'hex',
      prefix = '',
    } = options;
    
    const signature = headers[headerName.toLowerCase()] || headers[headerName];
    
    if (!signature) {
      throw new Error(`Missing ${headerName} header`);
    }
    
    const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const expectedSignature = prefix + crypto
      .createHmac(algorithm, secret)
      .update(payloadString)
      .digest(encoding);
    
    return this.secureCompare(signature, expectedSignature);
  }

  /**
   * Timing-safe string comparison
   */
  secureCompare(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') {
      return false;
    }
    
    if (a.length !== b.length) {
      return false;
    }
    
    return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  }

  /**
   * Get supported providers
   */
  getSupportedProviders() {
    return Object.keys(this.verifiers);
  }

  /**
   * Add custom verifier
   */
  addVerifier(name, verifierFn) {
    this.verifiers[name.toLowerCase()] = verifierFn;
    this.logger.log('Added custom verifier', { name });
  }
}

// Singleton instance
const webhookVerificationService = new WebhookVerificationService();

module.exports = webhookVerificationService;
