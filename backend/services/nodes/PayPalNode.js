/**
 * PayPal Node
 * Full PayPal REST API: orders, payments, subscriptions, plans, invoices, payouts, disputes, products, webhooks
 */

const ActionNode = require('../ActionNode');
const https = require('https');

class PayPalNode extends ActionNode {
  constructor(id, type, config = {}) {
    super(id, type, config);
    this.updateConfig(config);

    // Rate limiting state
    this.lastRequestTime = null;
    this.requestCount = 0;
    this.rateLimitWindow = 60000;
    this.maxRequestsPerWindow = 50;
  }

  updateConfig(config = {}) {
    this.config = config;
    this.environment = config.environment || 'sandbox';
    this.resource = config.resource || 'order';
    this.operation = config.orderOperation || config.paymentOperation || config.subscriptionOperation ||
                     config.planOperation || config.invoiceOperation || config.payoutOperation ||
                     config.disputeOperation || config.productOperation || config.webhookOperation ||
                     config.operation || 'create';
    this.currency = config.currency || 'USD';
  }

  async performExecution(inputs, context) {

    const inputData = this.extractInputData(inputs);
    const credentials = context.getNodeCredentials?.(this.id);
    const clientId = credentials?.data?.clientId || this.config.clientId;
    const clientSecret = credentials?.data?.clientSecret || this.config.clientSecret;

    if (!clientId || !clientSecret) {
      throw new Error('PayPal client ID and secret are required');
    }

    try {
      const accessToken = await this.getAccessToken(clientId, clientSecret);
      const c = this.config;
      const d = inputData;
      const resolve = (field) => this.processTemplate(c[field] || d[field] || '', inputs, context);
      let result;

      switch (this.resource) {
        case 'order':        result = await this.executeOrder(accessToken, resolve); break;
        case 'payment':      result = await this.executePayment(accessToken, resolve); break;
        case 'subscription': result = await this.executeSubscription(accessToken, resolve); break;
        case 'plan':         result = await this.executePlan(accessToken, resolve); break;
        case 'invoice':      result = await this.executeInvoice(accessToken, resolve); break;
        case 'payout':       result = await this.executePayout(accessToken, resolve); break;
        case 'dispute':      result = await this.executeDispute(accessToken, resolve); break;
        case 'product':      result = await this.executeProduct(accessToken, resolve); break;
        case 'webhook':      result = await this.executeWebhook(accessToken, resolve); break;
        default: throw new Error(`Unknown resource: ${this.resource}`);
      }

      return { success: true, resource: this.resource, operation: this.operation, environment: this.environment, data: result };
    } catch (error) {
      throw new Error(`PayPal API error: ${error.message}`);
    }
  }

  // ===== ORDER =====
  async executeOrder(token, r) {
    const c = this.config;
    switch (this.operation) {
      case 'create': {
        const body = {
          intent: c.intent || 'CAPTURE',
          purchase_units: [{
            amount: { currency_code: this.currency, value: String(r('amount')) },
            description: r('description') || undefined,
          }],
        };
        if (c.items) {
          try { body.purchase_units[0].items = JSON.parse(c.items); } catch (e) { /* skip */ }
        }
        if (c.returnUrl || c.cancelUrl) {
          body.application_context = { return_url: c.returnUrl, cancel_url: c.cancelUrl };
        }
        return this.makeRequest(token, 'POST', '/v2/checkout/orders', body);
      }
      case 'get': return this.makeRequest(token, 'GET', `/v2/checkout/orders/${r('orderId')}`);
      case 'capture': return this.makeRequest(token, 'POST', `/v2/checkout/orders/${r('orderId')}/capture`);
      case 'authorize': return this.makeRequest(token, 'POST', `/v2/checkout/orders/${r('orderId')}/authorize`);
      case 'update': return this.makeRequest(token, 'PATCH', `/v2/checkout/orders/${r('orderId')}`, [{ op: 'replace', path: "/purchase_units/@reference_id=='default'/amount", value: { currency_code: this.currency, value: String(r('amount')) } }]);
      case 'confirm': return this.makeRequest(token, 'POST', `/v2/checkout/orders/${r('orderId')}/confirm-payment-source`);
      default: throw new Error(`Unknown order operation: ${this.operation}`);
    }
  }

  // ===== PAYMENT =====
  async executePayment(token, r) {
    switch (this.operation) {
      case 'captureAuthorization': {
        const body = r('amount') ? { amount: { currency_code: this.currency, value: String(r('amount')) } } : {};
        return this.makeRequest(token, 'POST', `/v2/payments/authorizations/${r('authorizationId')}/capture`, body);
      }
      case 'reauthorize': return this.makeRequest(token, 'POST', `/v2/payments/authorizations/${r('authorizationId')}/reauthorize`);
      case 'voidAuthorization': return this.makeRequest(token, 'POST', `/v2/payments/authorizations/${r('authorizationId')}/void`);
      case 'getCapture': return this.makeRequest(token, 'GET', `/v2/payments/captures/${r('captureId')}`);
      case 'refundCapture': {
        const body = r('amount') ? { amount: { currency_code: this.currency, value: String(r('amount')) } } : {};
        return this.makeRequest(token, 'POST', `/v2/payments/captures/${r('captureId')}/refund`, body);
      }
      case 'getRefund': return this.makeRequest(token, 'GET', `/v2/payments/refunds/${r('refundId')}`);
      default: throw new Error(`Unknown payment operation: ${this.operation}`);
    }
  }

  // ===== SUBSCRIPTION =====
  async executeSubscription(token, r) {
    const c = this.config;
    switch (this.operation) {
      case 'create': {
        const body = { plan_id: r('planId') };
        if (c.subscriberEmail || c.subscriberName) {
          body.subscriber = {};
          if (c.subscriberEmail) body.subscriber.email_address = c.subscriberEmail;
          if (c.subscriberName) body.subscriber.name = { given_name: c.subscriberName };
        }
        if (c.startTime) body.start_time = c.startTime;
        return this.makeRequest(token, 'POST', '/v1/billing/subscriptions', body);
      }
      case 'get': return this.makeRequest(token, 'GET', `/v1/billing/subscriptions/${r('subscriptionId')}`);
      case 'update': return this.makeRequest(token, 'PATCH', `/v1/billing/subscriptions/${r('subscriptionId')}`, [{ op: 'replace', path: '/plan_id', value: r('planId') }]);
      case 'activate': return this.makeRequest(token, 'POST', `/v1/billing/subscriptions/${r('subscriptionId')}/activate`);
      case 'suspend': return this.makeRequest(token, 'POST', `/v1/billing/subscriptions/${r('subscriptionId')}/suspend`, { reason: c.reason || 'Suspended by workflow' });
      case 'cancel': return this.makeRequest(token, 'POST', `/v1/billing/subscriptions/${r('subscriptionId')}/cancel`, { reason: c.reason || 'Cancelled by workflow' });
      case 'capturePayment': return this.makeRequest(token, 'POST', `/v1/billing/subscriptions/${r('subscriptionId')}/capture`, { note: c.note || 'Payment capture', amount: { currency_code: this.currency, value: String(r('amount')) } });
      case 'revise': return this.makeRequest(token, 'POST', `/v1/billing/subscriptions/${r('subscriptionId')}/revise`, { plan_id: r('planId') });
      case 'getTransactions': return this.makeRequest(token, 'GET', `/v1/billing/subscriptions/${r('subscriptionId')}/transactions?start_time=${c.startTime || '2020-01-01T00:00:00Z'}&end_time=${c.endTime || new Date().toISOString()}`);
      default: throw new Error(`Unknown subscription operation: ${this.operation}`);
    }
  }

  // ===== PLAN =====
  async executePlan(token, r) {
    const c = this.config;
    switch (this.operation) {
      case 'create': {
        const body = { product_id: r('productId'), name: c.planName || 'Plan', description: r('description') || '', billing_cycles: [], payment_preferences: { auto_bill_outstanding: true } };
        if (c.billingCycles) { try { body.billing_cycles = JSON.parse(c.billingCycles); } catch (e) { /* skip */ } }
        return this.makeRequest(token, 'POST', '/v1/billing/plans', body);
      }
      case 'get': return this.makeRequest(token, 'GET', `/v1/billing/plans/${r('planId')}`);
      case 'list': return this.makeRequest(token, 'GET', `/v1/billing/plans?page=${c.page || 1}&page_size=${c.pageSize || 20}`);
      case 'update': return this.makeRequest(token, 'PATCH', `/v1/billing/plans/${r('planId')}`, [{ op: 'replace', path: '/name', value: c.planName }, { op: 'replace', path: '/description', value: r('description') }]);
      case 'activate': return this.makeRequest(token, 'POST', `/v1/billing/plans/${r('planId')}/activate`);
      case 'deactivate': return this.makeRequest(token, 'POST', `/v1/billing/plans/${r('planId')}/deactivate`);
      case 'updatePricing': {
        const schemes = c.billingCycles ? JSON.parse(c.billingCycles) : [];
        return this.makeRequest(token, 'POST', `/v1/billing/plans/${r('planId')}/update-pricing-schemes`, { pricing_schemes: schemes });
      }
      default: throw new Error(`Unknown plan operation: ${this.operation}`);
    }
  }

  // ===== INVOICE =====
  async executeInvoice(token, r) {
    const c = this.config;
    switch (this.operation) {
      case 'create': {
        const body = { detail: { invoice_number: c.invoiceNumber || `INV-${Date.now()}`, currency_code: this.currency, note: c.note || '' } };
        if (c.dueDate) body.detail.payment_term = { due_date: c.dueDate };
        if (c.recipientEmail) body.primary_recipients = [{ billing_info: { email_address: c.recipientEmail, name: c.recipientName ? { given_name: c.recipientName } : undefined } }];
        if (c.invoiceItems) { try { body.items = JSON.parse(c.invoiceItems); } catch (e) { /* skip */ } }
        return this.makeRequest(token, 'POST', '/v2/invoicing/invoices', body);
      }
      case 'get': return this.makeRequest(token, 'GET', `/v2/invoicing/invoices/${r('invoiceId')}`);
      case 'list': return this.makeRequest(token, 'GET', `/v2/invoicing/invoices?page=${c.page || 1}&page_size=${c.pageSize || 20}`);
      case 'update': {
        const body = { detail: { invoice_number: c.invoiceNumber, currency_code: this.currency, note: c.note || '' } };
        if (c.invoiceItems) { try { body.items = JSON.parse(c.invoiceItems); } catch (e) { /* skip */ } }
        return this.makeRequest(token, 'PUT', `/v2/invoicing/invoices/${r('invoiceId')}`, body);
      }
      case 'delete': return this.makeRequest(token, 'DELETE', `/v2/invoicing/invoices/${r('invoiceId')}`);
      case 'send': return this.makeRequest(token, 'POST', `/v2/invoicing/invoices/${r('invoiceId')}/send`, { send_to_recipient: true });
      case 'sendReminder': return this.makeRequest(token, 'POST', `/v2/invoicing/invoices/${r('invoiceId')}/remind`, { subject: 'Reminder', note: c.note || 'Payment reminder' });
      case 'cancel': return this.makeRequest(token, 'POST', `/v2/invoicing/invoices/${r('invoiceId')}/cancel`, { send_to_recipient: true });
      case 'recordPayment': return this.makeRequest(token, 'POST', `/v2/invoicing/invoices/${r('invoiceId')}/payments`, { method: 'OTHER', amount: { currency_code: this.currency, value: String(r('amount')) } });
      case 'recordRefund': return this.makeRequest(token, 'POST', `/v2/invoicing/invoices/${r('invoiceId')}/refunds`, { method: 'OTHER', amount: { currency_code: this.currency, value: String(r('amount')) } });
      case 'generateQrCode': return this.makeRequest(token, 'POST', `/v2/invoicing/invoices/${r('invoiceId')}/generate-qr-code`, { width: 400, height: 400 });
      default: throw new Error(`Unknown invoice operation: ${this.operation}`);
    }
  }

  // ===== PAYOUT =====
  async executePayout(token, r) {
    const c = this.config;
    switch (this.operation) {
      case 'create': {
        const body = { sender_batch_header: { sender_batch_id: c.senderBatchId || `batch_${Date.now()}`, email_subject: c.emailSubject || 'You have a payout!' } };
        if (c.payoutItems) { try { body.items = JSON.parse(c.payoutItems); } catch (e) { /* skip */ } }
        else if (c.payoutEmail && r('amount')) {
          body.items = [{ recipient_type: 'EMAIL', amount: { value: String(r('amount')), currency: this.currency }, receiver: c.payoutEmail }];
        }
        return this.makeRequest(token, 'POST', '/v1/payments/payouts', body);
      }
      case 'get': return this.makeRequest(token, 'GET', `/v1/payments/payouts/${r('payoutBatchId')}`);
      case 'getItem': return this.makeRequest(token, 'GET', `/v1/payments/payouts-item/${r('payoutItemId')}`);
      case 'cancelItem': return this.makeRequest(token, 'POST', `/v1/payments/payouts-item/${r('payoutItemId')}/cancel`);
      default: throw new Error(`Unknown payout operation: ${this.operation}`);
    }
  }

  // ===== DISPUTE =====
  async executeDispute(token, r) {
    const c = this.config;
    switch (this.operation) {
      case 'list': return this.makeRequest(token, 'GET', `/v1/customer/disputes?page_size=${c.pageSize || 20}`);
      case 'get': return this.makeRequest(token, 'GET', `/v1/customer/disputes/${r('disputeId')}`);
      case 'accept': return this.makeRequest(token, 'POST', `/v1/customer/disputes/${r('disputeId')}/accept-claim`, { note: c.note || 'Claim accepted' });
      case 'sendMessage': return this.makeRequest(token, 'POST', `/v1/customer/disputes/${r('disputeId')}/send-message`, { message: c.disputeMessage || '' });
      case 'provideEvidence': return this.makeRequest(token, 'POST', `/v1/customer/disputes/${r('disputeId')}/provide-evidence`);
      case 'appeal': return this.makeRequest(token, 'POST', `/v1/customer/disputes/${r('disputeId')}/appeal`, { note: c.disputeMessage || '' });
      case 'escalate': return this.makeRequest(token, 'POST', `/v1/customer/disputes/${r('disputeId')}/escalate`, { note: c.note || 'Escalated' });
      default: throw new Error(`Unknown dispute operation: ${this.operation}`);
    }
  }

  // ===== PRODUCT =====
  async executeProduct(token, r) {
    const c = this.config;
    switch (this.operation) {
      case 'create': return this.makeRequest(token, 'POST', '/v1/catalogs/products', { name: c.productName, description: r('description') || '', type: c.productType || 'SERVICE' });
      case 'get': return this.makeRequest(token, 'GET', `/v1/catalogs/products/${r('productId')}`);
      case 'list': return this.makeRequest(token, 'GET', `/v1/catalogs/products?page=${c.page || 1}&page_size=${c.pageSize || 20}`);
      case 'update': return this.makeRequest(token, 'PATCH', `/v1/catalogs/products/${r('productId')}`, [{ op: 'replace', path: '/description', value: r('description') }]);
      default: throw new Error(`Unknown product operation: ${this.operation}`);
    }
  }

  // ===== WEBHOOK =====
  async executeWebhook(token, r) {
    const c = this.config;
    const eventTypes = (c.eventTypes || []).map(e => ({ name: e }));
    switch (this.operation) {
      case 'create': return this.makeRequest(token, 'POST', '/v1/notifications/webhooks', { url: c.webhookUrl, event_types: eventTypes });
      case 'get': return this.makeRequest(token, 'GET', `/v1/notifications/webhooks/${r('webhookId')}`);
      case 'list': return this.makeRequest(token, 'GET', '/v1/notifications/webhooks');
      case 'update': return this.makeRequest(token, 'PATCH', `/v1/notifications/webhooks/${r('webhookId')}`, [{ op: 'replace', path: '/url', value: c.webhookUrl }, { op: 'replace', path: '/event_types', value: eventTypes }]);
      case 'delete': return this.makeRequest(token, 'DELETE', `/v1/notifications/webhooks/${r('webhookId')}`);
      case 'listEventTypes': return this.makeRequest(token, 'GET', '/v1/notifications/webhooks-event-types');
      case 'verifySignature': return this.makeRequest(token, 'POST', '/v1/notifications/verify-webhook-signature', c.signatureData || {});
      default: throw new Error(`Unknown webhook operation: ${this.operation}`);
    }
  }

  getHost() {
    return this.environment === 'sandbox' 
      ? 'api-m.sandbox.paypal.com' 
      : 'api-m.paypal.com';
  }

  async getAccessToken(clientId, clientSecret) {
    return new Promise((resolve, reject) => {
      const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const body = 'grant_type=client_credentials';

      const options = {
        hostname: this.getHost(),
        path: '/v1/oauth2/token',
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': body.length,
        },
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (json.access_token) {
              resolve(json.access_token);
            } else {
              reject(new Error(json.error_description || 'Failed to get access token'));
            }
          } catch (e) {
            reject(new Error('Invalid response'));
          }
        });
      });

      req.on('error', reject);
      req.write(body);
      req.end();
    });
  }

  async makeRequest(accessToken, method, path, body = null) {
    // Check rate limit before making request
    await this.checkRateLimit();
    
    return new Promise((resolve, reject) => {
      const options = {
        hostname: this.getHost(),
        path,
        method,
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            // Handle rate limit response
            if (res.statusCode === 429) {
              const retryAfter = res.headers['retry-after'] || 60;
              reject(new Error(`PayPal rate limit exceeded. Retry after ${retryAfter} seconds.`));
              return;
            }
            
            if (!data) {
              resolve({ status: res.statusCode });
              return;
            }
            const json = JSON.parse(data);
            if (res.statusCode >= 400) {
              reject(new Error(json.message || json.error_description || `HTTP ${res.statusCode}`));
            } else {
              resolve(json);
            }
          } catch (e) {
            resolve({ raw: data, status: res.statusCode });
          }
        });
      });

      req.on('error', reject);
      if (body) {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  /**
   * Check rate limit and wait if necessary
   */
  async checkRateLimit() {
    const now = Date.now();
    
    // Reset counter if window has passed
    if (this.lastRequestTime && (now - this.lastRequestTime) > this.rateLimitWindow) {
      this.requestCount = 0;
    }
    
    // Check if we've exceeded the limit
    if (this.requestCount >= this.maxRequestsPerWindow) {
      const waitTime = this.rateLimitWindow - (now - this.lastRequestTime);
      if (waitTime > 0) {
        this.logger.warn(`PayPal rate limit reached. Waiting ${waitTime}ms before next request.`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        this.requestCount = 0;
      }
    }
    
    // Add minimum delay between requests (200ms)
    if (this.lastRequestTime) {
      const timeSinceLastRequest = now - this.lastRequestTime;
      const minDelay = 200;
      
      if (timeSinceLastRequest < minDelay) {
        await new Promise(resolve => setTimeout(resolve, minDelay - timeSinceLastRequest));
      }
    }
    
    this.lastRequestTime = Date.now();
    this.requestCount++;
  }

  getNodeMetadata() {
    return {
      ...super.getNodeMetadata(),
      name: 'PayPal',
      description: 'PayPal: orders, payments, subscriptions, invoices, payouts, disputes',
      icon: '💳',
      color: '#003087',
      category: 'integrations',
      credentials: { required: true, type: 'oauth2', provider: 'paypal' },
    };
  }
}

module.exports = PayPalNode;
