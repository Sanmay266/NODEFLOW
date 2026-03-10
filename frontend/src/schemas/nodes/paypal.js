/**
 * PayPal Node Schema
 * Full PayPal REST API integration for payments, orders, subscriptions, invoices
 */

import { COMMON_FIELDS } from '../common-fields.js';

const paypalSchema = {
  type: 'paypal',
  category: 'payments',
  name: 'PayPal',
  description: 'PayPal: orders, payments, subscriptions, invoices, payouts, disputes',
  icon: '💳',
  color: '#003087',
  
  hasErrorPort: true,
  credentialType: 'paypal',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    // Authentication
    clientId: {
      type: 'password',
      label: 'Client ID',
      placeholder: 'PayPal Client ID',
      group: 'authentication'
    },
    
    clientSecret: {
      type: 'password',
      label: 'Client Secret',
      placeholder: 'PayPal Client Secret',
      group: 'authentication'
    },
    
    environment: {
      type: 'select',
      label: 'Environment',
      options: [
        { value: 'sandbox', label: 'Sandbox (Testing)' },
        { value: 'live', label: 'Live (Production)' }
      ],
      default: 'sandbox',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'order', label: 'Order' },
        { value: 'payment', label: 'Payment' },
        { value: 'subscription', label: 'Subscription' },
        { value: 'plan', label: 'Billing Plan' },
        { value: 'invoice', label: 'Invoice' },
        { value: 'payout', label: 'Payout' },
        { value: 'dispute', label: 'Dispute' },
        { value: 'product', label: 'Product' },
        { value: 'webhook', label: 'Webhook' }
      ],
      default: 'order',
      group: 'operation'
    },
    
    // Order Operations
    orderOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Order' },
        { value: 'get', label: 'Get Order' },
        { value: 'capture', label: 'Capture Order' },
        { value: 'authorize', label: 'Authorize Order' },
        { value: 'update', label: 'Update Order' },
        { value: 'confirm', label: 'Confirm Order' }
      ],
      default: 'create',
      showIf: { resource: 'order' },
      group: 'operation'
    },
    
    // Payment Operations
    paymentOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'captureAuthorization', label: 'Capture Authorization' },
        { value: 'reauthorize', label: 'Reauthorize' },
        { value: 'voidAuthorization', label: 'Void Authorization' },
        { value: 'getCapture', label: 'Get Capture Details' },
        { value: 'refundCapture', label: 'Refund Capture' },
        { value: 'getRefund', label: 'Get Refund Details' }
      ],
      default: 'captureAuthorization',
      showIf: { resource: 'payment' },
      group: 'operation'
    },
    
    // Subscription Operations
    subscriptionOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Subscription' },
        { value: 'get', label: 'Get Subscription' },
        { value: 'update', label: 'Update Subscription' },
        { value: 'activate', label: 'Activate Subscription' },
        { value: 'suspend', label: 'Suspend Subscription' },
        { value: 'cancel', label: 'Cancel Subscription' },
        { value: 'capturePayment', label: 'Capture Payment' },
        { value: 'revise', label: 'Revise Subscription' },
        { value: 'getTransactions', label: 'Get Transactions' }
      ],
      default: 'create',
      showIf: { resource: 'subscription' },
      group: 'operation'
    },
    
    // Plan Operations
    planOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Plan' },
        { value: 'get', label: 'Get Plan' },
        { value: 'list', label: 'List Plans' },
        { value: 'update', label: 'Update Plan' },
        { value: 'activate', label: 'Activate Plan' },
        { value: 'deactivate', label: 'Deactivate Plan' },
        { value: 'updatePricing', label: 'Update Pricing' }
      ],
      default: 'list',
      showIf: { resource: 'plan' },
      group: 'operation'
    },
    
    // Invoice Operations
    invoiceOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Invoice' },
        { value: 'get', label: 'Get Invoice' },
        { value: 'list', label: 'List Invoices' },
        { value: 'update', label: 'Update Invoice' },
        { value: 'delete', label: 'Delete Invoice' },
        { value: 'send', label: 'Send Invoice' },
        { value: 'sendReminder', label: 'Send Reminder' },
        { value: 'cancel', label: 'Cancel Invoice' },
        { value: 'recordPayment', label: 'Record Payment' },
        { value: 'recordRefund', label: 'Record Refund' },
        { value: 'generateQrCode', label: 'Generate QR Code' }
      ],
      default: 'create',
      showIf: { resource: 'invoice' },
      group: 'operation'
    },
    
    // Payout Operations
    payoutOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Payout' },
        { value: 'get', label: 'Get Payout' },
        { value: 'getItem', label: 'Get Payout Item' },
        { value: 'cancelItem', label: 'Cancel Payout Item' }
      ],
      default: 'create',
      showIf: { resource: 'payout' },
      group: 'operation'
    },
    
    // Dispute Operations
    disputeOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'list', label: 'List Disputes' },
        { value: 'get', label: 'Get Dispute' },
        { value: 'accept', label: 'Accept Claim' },
        { value: 'sendMessage', label: 'Send Message' },
        { value: 'provideEvidence', label: 'Provide Evidence' },
        { value: 'appeal', label: 'Appeal' },
        { value: 'escalate', label: 'Escalate' }
      ],
      default: 'list',
      showIf: { resource: 'dispute' },
      group: 'operation'
    },
    
    // Product Operations
    productOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Product' },
        { value: 'get', label: 'Get Product' },
        { value: 'list', label: 'List Products' },
        { value: 'update', label: 'Update Product' }
      ],
      default: 'list',
      showIf: { resource: 'product' },
      group: 'operation'
    },
    
    // Webhook Operations
    webhookOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Webhook' },
        { value: 'get', label: 'Get Webhook' },
        { value: 'list', label: 'List Webhooks' },
        { value: 'update', label: 'Update Webhook' },
        { value: 'delete', label: 'Delete Webhook' },
        { value: 'listEventTypes', label: 'List Event Types' },
        { value: 'verifySignature', label: 'Verify Signature' }
      ],
      default: 'list',
      showIf: { resource: 'webhook' },
      group: 'operation'
    },
    
    // Order Fields
    orderId: {
      type: 'string',
      label: 'Order ID',
      showIf: { resource: 'order', orderOperation: ['get', 'capture', 'authorize', 'update', 'confirm'] },
      group: 'order'
    },
    
    intent: {
      type: 'select',
      label: 'Intent',
      options: [
        { value: 'CAPTURE', label: 'Capture (immediate payment)' },
        { value: 'AUTHORIZE', label: 'Authorize (capture later)' }
      ],
      default: 'CAPTURE',
      showIf: { resource: 'order', orderOperation: 'create' },
      group: 'order'
    },
    
    amount: {
      type: 'string',
      label: 'Amount',
      placeholder: '10.00',
      showIf: { 
        resource: ['order', 'payment', 'invoice', 'payout'],
        orderOperation: 'create',
        paymentOperation: ['captureAuthorization', 'refundCapture'],
        invoiceOperation: 'recordPayment'
      },
      group: 'order'
    },
    
    currency: {
      type: 'select',
      label: 'Currency',
      options: [
        { value: 'USD', label: 'USD - US Dollar' },
        { value: 'EUR', label: 'EUR - Euro' },
        { value: 'GBP', label: 'GBP - British Pound' },
        { value: 'CAD', label: 'CAD - Canadian Dollar' },
        { value: 'AUD', label: 'AUD - Australian Dollar' },
        { value: 'JPY', label: 'JPY - Japanese Yen' },
        { value: 'CHF', label: 'CHF - Swiss Franc' },
        { value: 'BRL', label: 'BRL - Brazilian Real' },
        { value: 'MXN', label: 'MXN - Mexican Peso' }
      ],
      default: 'USD',
      showIf: { 
        resource: ['order', 'invoice', 'payout', 'plan'],
        orderOperation: 'create',
        invoiceOperation: 'create',
        payoutOperation: 'create',
        planOperation: ['create', 'updatePricing']
      },
      group: 'order'
    },
    
    description: {
      type: 'string',
      label: 'Description',
      showIf: { 
        resource: ['order', 'product', 'plan'],
        orderOperation: 'create',
        productOperation: ['create', 'update'],
        planOperation: ['create', 'update']
      },
      group: 'order'
    },
    
    returnUrl: {
      type: 'string',
      label: 'Return URL',
      placeholder: 'https://example.com/success',
      showIf: { resource: 'order', orderOperation: 'create' },
      group: 'order'
    },
    
    cancelUrl: {
      type: 'string',
      label: 'Cancel URL',
      placeholder: 'https://example.com/cancel',
      showIf: { resource: 'order', orderOperation: 'create' },
      group: 'order'
    },
    
    items: {
      type: 'code',
      label: 'Items (JSON)',
      language: 'json',
      placeholder: '[{"name": "Item", "quantity": "1", "unit_amount": {"currency_code": "USD", "value": "10.00"}}]',
      showIf: { resource: 'order', orderOperation: 'create' },
      group: 'order'
    },
    
    // Payment Fields
    authorizationId: {
      type: 'string',
      label: 'Authorization ID',
      showIf: { resource: 'payment', paymentOperation: ['captureAuthorization', 'reauthorize', 'voidAuthorization'] },
      group: 'payment'
    },
    
    captureId: {
      type: 'string',
      label: 'Capture ID',
      showIf: { resource: 'payment', paymentOperation: ['getCapture', 'refundCapture'] },
      group: 'payment'
    },
    
    refundId: {
      type: 'string',
      label: 'Refund ID',
      showIf: { resource: 'payment', paymentOperation: 'getRefund' },
      group: 'payment'
    },
    
    // Subscription Fields
    subscriptionId: {
      type: 'string',
      label: 'Subscription ID',
      showIf: { resource: 'subscription', subscriptionOperation: ['get', 'update', 'activate', 'suspend', 'cancel', 'capturePayment', 'revise', 'getTransactions'] },
      group: 'subscription'
    },
    
    planId: {
      type: 'string',
      label: 'Plan ID',
      showIf: { 
        resource: ['subscription', 'plan'],
        subscriptionOperation: ['create', 'revise'],
        planOperation: ['get', 'update', 'activate', 'deactivate', 'updatePricing']
      },
      group: 'subscription'
    },
    
    subscriberEmail: {
      type: 'string',
      label: 'Subscriber Email',
      showIf: { resource: 'subscription', subscriptionOperation: 'create' },
      group: 'subscription'
    },
    
    subscriberName: {
      type: 'string',
      label: 'Subscriber Name',
      showIf: { resource: 'subscription', subscriptionOperation: 'create' },
      group: 'subscription'
    },
    
    startTime: {
      type: 'string',
      label: 'Start Time',
      placeholder: '2024-01-01T00:00:00Z',
      showIf: { resource: 'subscription', subscriptionOperation: 'create' },
      group: 'subscription'
    },
    
    // Plan Fields
    planName: {
      type: 'string',
      label: 'Plan Name',
      showIf: { resource: 'plan', planOperation: ['create', 'update'] },
      group: 'plan'
    },
    
    productId: {
      type: 'string',
      label: 'Product ID',
      showIf: { 
        resource: ['plan', 'product'],
        planOperation: 'create',
        productOperation: ['get', 'update']
      },
      group: 'plan'
    },
    
    billingCycles: {
      type: 'code',
      label: 'Billing Cycles (JSON)',
      language: 'json',
      placeholder: '[{"frequency": {"interval_unit": "MONTH", "interval_count": 1}, "tenure_type": "REGULAR", "sequence": 1, "total_cycles": 0, "pricing_scheme": {"fixed_price": {"value": "10", "currency_code": "USD"}}}]',
      showIf: { resource: 'plan', planOperation: 'create' },
      group: 'plan'
    },
    
    // Invoice Fields
    invoiceId: {
      type: 'string',
      label: 'Invoice ID',
      showIf: { resource: 'invoice', invoiceOperation: ['get', 'update', 'delete', 'send', 'sendReminder', 'cancel', 'recordPayment', 'recordRefund', 'generateQrCode'] },
      group: 'invoice'
    },
    
    invoiceNumber: {
      type: 'string',
      label: 'Invoice Number',
      showIf: { resource: 'invoice', invoiceOperation: ['create', 'update'] },
      group: 'invoice'
    },
    
    recipientEmail: {
      type: 'string',
      label: 'Recipient Email',
      showIf: { resource: 'invoice', invoiceOperation: 'create' },
      group: 'invoice'
    },
    
    recipientName: {
      type: 'string',
      label: 'Recipient Name',
      showIf: { resource: 'invoice', invoiceOperation: 'create' },
      group: 'invoice'
    },
    
    invoiceItems: {
      type: 'code',
      label: 'Invoice Items (JSON)',
      language: 'json',
      placeholder: '[{"name": "Service", "quantity": "1", "unit_amount": {"currency_code": "USD", "value": "100.00"}}]',
      showIf: { resource: 'invoice', invoiceOperation: ['create', 'update'] },
      group: 'invoice'
    },
    
    dueDate: {
      type: 'string',
      label: 'Due Date',
      placeholder: '2024-12-31',
      showIf: { resource: 'invoice', invoiceOperation: ['create', 'update'] },
      group: 'invoice'
    },
    
    note: {
      type: 'textarea',
      label: 'Note',
      showIf: { resource: 'invoice', invoiceOperation: ['create', 'update', 'sendReminder'] },
      group: 'invoice'
    },
    
    // Payout Fields
    payoutBatchId: {
      type: 'string',
      label: 'Payout Batch ID',
      showIf: { resource: 'payout', payoutOperation: 'get' },
      group: 'payout'
    },
    
    payoutItemId: {
      type: 'string',
      label: 'Payout Item ID',
      showIf: { resource: 'payout', payoutOperation: ['getItem', 'cancelItem'] },
      group: 'payout'
    },
    
    payoutItems: {
      type: 'code',
      label: 'Payout Items (JSON)',
      language: 'json',
      placeholder: '[{"recipient_type": "EMAIL", "receiver": "recipient@example.com", "amount": {"value": "10.00", "currency": "USD"}}]',
      showIf: { resource: 'payout', payoutOperation: 'create' },
      group: 'payout'
    },
    
    senderBatchId: {
      type: 'string',
      label: 'Sender Batch ID',
      placeholder: 'Unique batch ID',
      showIf: { resource: 'payout', payoutOperation: 'create' },
      group: 'payout'
    },
    
    emailSubject: {
      type: 'string',
      label: 'Email Subject',
      placeholder: 'You have a payout!',
      showIf: { resource: 'payout', payoutOperation: 'create' },
      group: 'payout'
    },
    
    // Dispute Fields
    disputeId: {
      type: 'string',
      label: 'Dispute ID',
      showIf: { resource: 'dispute', disputeOperation: ['get', 'accept', 'sendMessage', 'provideEvidence', 'appeal', 'escalate'] },
      group: 'dispute'
    },
    
    disputeMessage: {
      type: 'textarea',
      label: 'Message',
      showIf: { resource: 'dispute', disputeOperation: ['sendMessage', 'appeal'] },
      group: 'dispute'
    },
    
    // Product Fields
    productName: {
      type: 'string',
      label: 'Product Name',
      showIf: { resource: 'product', productOperation: ['create', 'update'] },
      group: 'product'
    },
    
    productType: {
      type: 'select',
      label: 'Product Type',
      options: [
        { value: 'PHYSICAL', label: 'Physical' },
        { value: 'DIGITAL', label: 'Digital' },
        { value: 'SERVICE', label: 'Service' }
      ],
      default: 'SERVICE',
      showIf: { resource: 'product', productOperation: 'create' },
      group: 'product'
    },
    
    // Webhook Fields
    webhookId: {
      type: 'string',
      label: 'Webhook ID',
      showIf: { resource: 'webhook', webhookOperation: ['get', 'update', 'delete'] },
      group: 'webhook'
    },
    
    webhookUrl: {
      type: 'string',
      label: 'Webhook URL',
      placeholder: 'https://example.com/webhook',
      showIf: { resource: 'webhook', webhookOperation: ['create', 'update'] },
      group: 'webhook'
    },
    
    eventTypes: {
      type: 'multiselect',
      label: 'Event Types',
      options: [
        { value: 'PAYMENT.CAPTURE.COMPLETED', label: 'Payment Captured' },
        { value: 'PAYMENT.CAPTURE.DENIED', label: 'Payment Denied' },
        { value: 'PAYMENT.CAPTURE.REFUNDED', label: 'Payment Refunded' },
        { value: 'CHECKOUT.ORDER.APPROVED', label: 'Order Approved' },
        { value: 'CHECKOUT.ORDER.COMPLETED', label: 'Order Completed' },
        { value: 'BILLING.SUBSCRIPTION.CREATED', label: 'Subscription Created' },
        { value: 'BILLING.SUBSCRIPTION.ACTIVATED', label: 'Subscription Activated' },
        { value: 'BILLING.SUBSCRIPTION.CANCELLED', label: 'Subscription Cancelled' },
        { value: 'INVOICING.INVOICE.PAID', label: 'Invoice Paid' },
        { value: 'CUSTOMER.DISPUTE.CREATED', label: 'Dispute Created' }
      ],
      showIf: { resource: 'webhook', webhookOperation: ['create', 'update'] },
      group: 'webhook'
    },
    
    // Pagination
    page: {
      type: 'number',
      label: 'Page',
      default: 1,
      min: 1,
      group: 'pagination'
    },
    
    pageSize: {
      type: 'number',
      label: 'Page Size',
      default: 20,
      min: 1,
      max: 100,
      group: 'pagination'
    },
    
    // Common Fields
    timeout: COMMON_FIELDS.timeout,
    retryConfig: COMMON_FIELDS.retryConfig
  },
  
  groups: [
    { id: 'authentication', label: 'Authentication', defaultOpen: true },
    { id: 'operation', label: 'Operation', defaultOpen: true },
    { id: 'order', label: 'Order', defaultOpen: true },
    { id: 'payment', label: 'Payment', defaultOpen: true },
    { id: 'subscription', label: 'Subscription', defaultOpen: true },
    { id: 'plan', label: 'Billing Plan', defaultOpen: true },
    { id: 'invoice', label: 'Invoice', defaultOpen: true },
    { id: 'payout', label: 'Payout', defaultOpen: true },
    { id: 'dispute', label: 'Dispute', defaultOpen: true },
    { id: 'product', label: 'Product', defaultOpen: true },
    { id: 'webhook', label: 'Webhook', defaultOpen: true },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Order',
      config: {
        resource: 'order',
        orderOperation: 'create',
        intent: 'CAPTURE',
        amount: '29.99',
        currency: 'USD',
        description: 'Product purchase'
      }
    },
    {
      name: 'Create Subscription',
      config: {
        resource: 'subscription',
        subscriptionOperation: 'create',
        planId: 'P-xxx',
        subscriberEmail: 'customer@example.com'
      }
    },
    {
      name: 'Create Invoice',
      config: {
        resource: 'invoice',
        invoiceOperation: 'create',
        recipientEmail: 'client@example.com',
        invoiceItems: '[{"name": "Consulting", "quantity": "1", "unit_amount": {"currency_code": "USD", "value": "500.00"}}]'
      }
    }
  ]
};

export default paypalSchema;
