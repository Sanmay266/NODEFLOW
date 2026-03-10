/**
 * Stripe Node - Payment Processing Integration
 * Full Stripe API integration for payments, customers, subscriptions, and invoices
 * 
 * Resources:
 * - Customer: create, update, get, getAll, delete
 * - Charge: create, get, getAll, capture, refund
 * - PaymentIntent: create, confirm, cancel, get, getAll
 * - Subscription: create, update, cancel, get, getAll
 * - Invoice: create, finalize, pay, get, getAll
 * - Product: create, update, get, getAll
 * - Price: create, get, getAll
 */

const ActionNode = require('../ActionNode');

let fetch;

class StripeNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);

    this.apiUrl = 'https://api.stripe.com/v1';

    this.operationsCount = 0;
    this.operationsSuccessful = 0;
    this.operationsFailed = 0;

    // Rate limiting state
    this.rateLimitRemaining = null;
    this.rateLimitReset = null;
    this.lastRequestTime = null;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.resource = config.resource || 'customer';
    this.operation = config.operation || 'getAll';
    this.secretKey = config.secretKey || '';
  }

  async ensureFetch() {
    if (!fetch) {
      const nodeFetch = await import('node-fetch');
      fetch = nodeFetch.default;
    }
  }

  async performExecution(inputs, context) {
    await this.ensureFetch();

    let secretKey = this.secretKey;
    const credentials = context.getNodeCredentials?.(this.id);
    if (credentials?.data) {
      if (credentials.data.secretKey) secretKey = credentials.data.secretKey;
      if (credentials.data.apiKey) secretKey = credentials.data.apiKey;
      if (credentials.data.token) secretKey = credentials.data.token;
    }

    if (!secretKey) {
      throw new Error('Stripe secret key is required');
    }

    const inputData = this.extractInputData(inputs);
    try {
      let result;

      switch (this.resource) {
        case 'customer':
          result = await this.executeCustomerOperation(inputData, context, secretKey);
          break;
        case 'charge':
          result = await this.executeChargeOperation(inputData, context, secretKey);
          break;
        case 'paymentIntent':
          result = await this.executePaymentIntentOperation(inputData, context, secretKey);
          break;
        case 'subscription':
          result = await this.executeSubscriptionOperation(inputData, context, secretKey);
          break;
        case 'invoice':
          result = await this.executeInvoiceOperation(inputData, context, secretKey);
          break;
        case 'product':
          result = await this.executeProductOperation(inputData, context, secretKey);
          break;
        case 'price':
          result = await this.executePriceOperation(inputData, context, secretKey);
          break;
        default:
          throw new Error(`Unsupported resource: ${this.resource} `);
      }

      this.operationsCount++;
      this.operationsSuccessful++;
      return result;

    } catch (error) {
      this.operationsCount++;
      this.operationsFailed++;
      this.logger.error('Stripe operation failed', error);
      throw new Error(`Stripe ${this.resource}.${this.operation} failed: ${error.message} `);
    }
  }

  async executeCustomerOperation(inputData, context, secretKey) {
    switch (this.operation) {
      case 'create': {
        const params = this.buildParams(inputData, ['email', 'name', 'phone', 'description', 'metadata']);
        return this.makeApiCall('customers', 'POST', params, secretKey);
      }
      case 'update': {
        const customerId = this.config.customerId || inputData.customerId;
        const params = this.buildParams(inputData, ['email', 'name', 'phone', 'description', 'metadata']);
        return this.makeApiCall(`customers / ${customerId} `, 'POST', params, secretKey);
      }
      case 'get': {
        const customerId = this.config.customerId || inputData.customerId;
        return this.makeApiCall(`customers / ${customerId} `, 'GET', null, secretKey);
      }
      case 'getAll': {
        const limit = this.config.limit || 100;
        return this.makeApiCall(`customers ? limit = ${limit} `, 'GET', null, secretKey);
      }
      case 'delete': {
        const customerId = this.config.customerId || inputData.customerId;
        return this.makeApiCall(`customers / ${customerId} `, 'DELETE', null, secretKey);
      }
      default:
        throw new Error(`Unsupported customer operation: ${this.operation} `);
    }
  }

  async executeChargeOperation(inputData, context, secretKey) {
    switch (this.operation) {
      case 'create': {
        const params = {
          amount: this.config.amount || inputData.amount,
          currency: this.config.currency || inputData.currency || 'usd',
          source: this.config.source || inputData.source,
          customer: this.config.customerId || inputData.customerId,
          description: this.config.description || inputData.description,
        };
        return this.makeApiCall('charges', 'POST', params, secretKey);
      }
      case 'get': {
        const chargeId = this.config.chargeId || inputData.chargeId;
        return this.makeApiCall(`charges / ${chargeId} `, 'GET', null, secretKey);
      }
      case 'getAll': {
        const limit = this.config.limit || 100;
        return this.makeApiCall(`charges ? limit = ${limit} `, 'GET', null, secretKey);
      }
      case 'capture': {
        const chargeId = this.config.chargeId || inputData.chargeId;
        return this.makeApiCall(`charges / ${chargeId}/capture`, 'POST', {}, secretKey);
      }
      case 'refund': {
        const chargeId = this.config.chargeId || inputData.chargeId;
        const amount = this.config.refundAmount || inputData.refundAmount;
        const params = { charge: chargeId };
        if (amount) params.amount = amount;
        return this.makeApiCall('refunds', 'POST', params, secretKey);
      }
      default:
        throw new Error(`Unsupported charge operation: ${this.operation}`);
    }
  }

  async executePaymentIntentOperation(inputData, context, secretKey) {
    switch (this.operation) {
      case 'create': {
        const params = {
          amount: this.config.amount || inputData.amount,
          currency: this.config.currency || inputData.currency || 'usd',
          customer: this.config.customerId || inputData.customerId,
          payment_method_types: this.config.paymentMethodTypes || ['card'],
          description: this.config.description || inputData.description,
        };
        if (this.config.metadata) params.metadata = this.config.metadata;
        return this.makeApiCall('payment_intents', 'POST', params, secretKey);
      }
      case 'confirm': {
        const paymentIntentId = this.config.paymentIntentId || inputData.paymentIntentId;
        return this.makeApiCall(`payment_intents/${paymentIntentId}/confirm`, 'POST', {}, secretKey);
      }
      case 'cancel': {
        const paymentIntentId = this.config.paymentIntentId || inputData.paymentIntentId;
        return this.makeApiCall(`payment_intents/${paymentIntentId}/cancel`, 'POST', {}, secretKey);
      }
      case 'get': {
        const paymentIntentId = this.config.paymentIntentId || inputData.paymentIntentId;
        return this.makeApiCall(`payment_intents/${paymentIntentId}`, 'GET', null, secretKey);
      }
      case 'getAll': {
        const limit = this.config.limit || 100;
        return this.makeApiCall(`payment_intents?limit=${limit}`, 'GET', null, secretKey);
      }
      default:
        throw new Error(`Unsupported paymentIntent operation: ${this.operation}`);
    }
  }

  async executeSubscriptionOperation(inputData, context, secretKey) {
    switch (this.operation) {
      case 'create': {
        const params = {
          customer: this.config.customerId || inputData.customerId,
          items: [{ price: this.config.priceId || inputData.priceId }],
        };
        if (this.config.trialPeriodDays) params.trial_period_days = this.config.trialPeriodDays;
        return this.makeApiCall('subscriptions', 'POST', params, secretKey);
      }
      case 'update': {
        const subscriptionId = this.config.subscriptionId || inputData.subscriptionId;
        const params = {};
        if (this.config.priceId) params.items = [{ price: this.config.priceId }];
        if (this.config.cancelAtPeriodEnd !== undefined) params.cancel_at_period_end = this.config.cancelAtPeriodEnd;
        return this.makeApiCall(`subscriptions/${subscriptionId}`, 'POST', params, secretKey);
      }
      case 'cancel': {
        const subscriptionId = this.config.subscriptionId || inputData.subscriptionId;
        return this.makeApiCall(`subscriptions/${subscriptionId}`, 'DELETE', null, secretKey);
      }
      case 'get': {
        const subscriptionId = this.config.subscriptionId || inputData.subscriptionId;
        return this.makeApiCall(`subscriptions/${subscriptionId}`, 'GET', null, secretKey);
      }
      case 'getAll': {
        const limit = this.config.limit || 100;
        const customerId = this.config.customerId || inputData.customerId;
        let url = `subscriptions?limit=${limit}`;
        if (customerId) url += `&customer=${customerId}`;
        return this.makeApiCall(url, 'GET', null, secretKey);
      }
      default:
        throw new Error(`Unsupported subscription operation: ${this.operation}`);
    }
  }

  async executeInvoiceOperation(inputData, context, secretKey) {
    switch (this.operation) {
      case 'create': {
        const params = {
          customer: this.config.customerId || inputData.customerId,
          auto_advance: this.config.autoAdvance !== false,
        };
        if (this.config.description) params.description = this.config.description;
        return this.makeApiCall('invoices', 'POST', params, secretKey);
      }
      case 'finalize': {
        const invoiceId = this.config.invoiceId || inputData.invoiceId;
        return this.makeApiCall(`invoices/${invoiceId}/finalize`, 'POST', {}, secretKey);
      }
      case 'pay': {
        const invoiceId = this.config.invoiceId || inputData.invoiceId;
        return this.makeApiCall(`invoices/${invoiceId}/pay`, 'POST', {}, secretKey);
      }
      case 'get': {
        const invoiceId = this.config.invoiceId || inputData.invoiceId;
        return this.makeApiCall(`invoices/${invoiceId}`, 'GET', null, secretKey);
      }
      case 'getAll': {
        const limit = this.config.limit || 100;
        return this.makeApiCall(`invoices?limit=${limit}`, 'GET', null, secretKey);
      }
      default:
        throw new Error(`Unsupported invoice operation: ${this.operation}`);
    }
  }

  async executeProductOperation(inputData, context, secretKey) {
    switch (this.operation) {
      case 'create': {
        const params = {
          name: this.config.productName || inputData.productName,
          description: this.config.description || inputData.description,
          active: this.config.active !== false,
        };
        if (this.config.metadata) params.metadata = this.config.metadata;
        return this.makeApiCall('products', 'POST', params, secretKey);
      }
      case 'update': {
        const productId = this.config.productId || inputData.productId;
        const params = this.buildParams(inputData, ['name', 'description', 'active', 'metadata']);
        return this.makeApiCall(`products/${productId}`, 'POST', params, secretKey);
      }
      case 'get': {
        const productId = this.config.productId || inputData.productId;
        return this.makeApiCall(`products/${productId}`, 'GET', null, secretKey);
      }
      case 'getAll': {
        const limit = this.config.limit || 100;
        return this.makeApiCall(`products?limit=${limit}`, 'GET', null, secretKey);
      }
      default:
        throw new Error(`Unsupported product operation: ${this.operation}`);
    }
  }

  async executePriceOperation(inputData, context, secretKey) {
    switch (this.operation) {
      case 'create': {
        const params = {
          product: this.config.productId || inputData.productId,
          unit_amount: this.config.unitAmount || inputData.unitAmount,
          currency: this.config.currency || inputData.currency || 'usd',
          recurring: this.config.recurring ? {
            interval: this.config.interval || 'month',
            interval_count: this.config.intervalCount || 1,
          } : undefined,
        };
        return this.makeApiCall('prices', 'POST', params, secretKey);
      }
      case 'get': {
        const priceId = this.config.priceId || inputData.priceId;
        return this.makeApiCall(`prices/${priceId}`, 'GET', null, secretKey);
      }
      case 'getAll': {
        const limit = this.config.limit || 100;
        const productId = this.config.productId || inputData.productId;
        let url = `prices?limit=${limit}`;
        if (productId) url += `&product=${productId}`;
        return this.makeApiCall(url, 'GET', null, secretKey);
      }
      default:
        throw new Error(`Unsupported price operation: ${this.operation}`);
    }
  }

  buildParams(inputData, fields) {
    const params = {};
    for (const field of fields) {
      const value = this.config[field] || inputData[field];
      if (value !== undefined && value !== '') {
        params[field] = value;
      }
    }
    return params;
  }

  async makeApiCall(endpoint, method, body, secretKey) {
    // Check rate limit before making request
    await this.checkRateLimit();

    const url = `${this.apiUrl}/${endpoint}`;

    const options = {
      method,
      headers: {
        'Authorization': `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    };

    if (body && method !== 'GET') {
      options.body = new URLSearchParams(this.flattenObject(body)).toString();
    }

    this.lastRequestTime = Date.now();
    const response = await fetch(url, options);

    // Update rate limit info from response headers
    this.updateRateLimitInfo(response);

    const data = await response.json();

    if (!response.ok) {
      // Handle rate limit errors specifically
      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After') || 60;
        throw new Error(`Stripe rate limit exceeded. Retry after ${retryAfter} seconds.`);
      }
      throw new Error(data.error?.message || `Stripe API error: ${response.status}`);
    }

    return {
      success: true,
      operation: `${this.resource}.${this.operation}`,
      ...data,
    };
  }

  /**
   * Check rate limit and wait if necessary
   */
  async checkRateLimit() {
    if (this.rateLimitRemaining !== null && this.rateLimitRemaining <= 0) {
      if (this.rateLimitReset) {
        const now = Date.now();
        const waitTime = this.rateLimitReset - now;

        if (waitTime > 0) {
          this.logger.warn(`Rate limit reached. Waiting ${waitTime}ms before next request.`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
        }
      }
    }

    // Add minimum delay between requests (100ms) to be respectful
    if (this.lastRequestTime) {
      const timeSinceLastRequest = Date.now() - this.lastRequestTime;
      const minDelay = 100;

      if (timeSinceLastRequest < minDelay) {
        await new Promise(resolve => setTimeout(resolve, minDelay - timeSinceLastRequest));
      }
    }
  }

  /**
   * Update rate limit information from response headers
   */
  updateRateLimitInfo(response) {
    // Stripe doesn't expose rate limit headers in standard way,
    // but we can track based on 429 responses
    const remaining = response.headers.get('X-RateLimit-Remaining');
    const reset = response.headers.get('X-RateLimit-Reset');

    if (remaining !== null) {
      this.rateLimitRemaining = parseInt(remaining, 10);
    }

    if (reset !== null) {
      this.rateLimitReset = parseInt(reset, 10) * 1000; // Convert to milliseconds
    }
  }

  flattenObject(obj, prefix = '') {
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value === undefined) continue;
      const newKey = prefix ? `${prefix}[${key}]` : key;
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        Object.assign(result, this.flattenObject(value, newKey));
      } else if (Array.isArray(value)) {
        value.forEach((item, index) => {
          if (typeof item === 'object') {
            Object.assign(result, this.flattenObject(item, `${newKey}[${index}]`));
          } else {
            result[`${newKey}[${index}]`] = item;
          }
        });
      } else {
        result[newKey] = value;
      }
    }
    return result;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'Stripe',
      description: 'Stripe payments: customers, charges, subscriptions, invoices',
      icon: '💳',
      color: '#635BFF',
      category: 'payments',
      outputs: [
        { id: 'success', name: 'Success', type: 'object' },
        { id: 'error', name: 'Error', type: 'error' },
      ],
      credentials: {
        required: true,
        type: 'apiKey',
        provider: 'stripe',
      },
    };
  }

  getStatus() {
    return {
      ...super.getStatus(),
      resource: this.resource,
      operation: this.operation,
      operationsCount: this.operationsCount,
      operationsSuccessful: this.operationsSuccessful,
      operationsFailed: this.operationsFailed,
    };
  }
}

module.exports = StripeNode;
