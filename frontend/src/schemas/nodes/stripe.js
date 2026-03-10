/**
 * Stripe Node Schema
 * Payment processing for customers, charges, subscriptions, invoices
 */

import { COMMON_FIELDS } from '../common-fields.js';

const stripeSchema = {
  type: 'stripe',
  category: 'payments',
  name: 'Stripe',
  description: 'Stripe payments: customers, charges, subscriptions, invoices, products',
  icon: '💳',
  color: '#635BFF',
  
  hasErrorPort: true,
  credentialType: 'stripe',
  
  outputs: [
    { id: 'success', name: 'Success', type: 'object' },
    { id: 'error', name: 'Error', type: 'error' }
  ],
  
  configSchema: {
    credentialId: {
      type: 'credential',
      credentialType: 'stripe',
      label: 'Connect Credential',
      description: 'Select your saved stripe credential',
      required: false
    },
    // Authentication
    secretKey: {
      type: 'password',
      label: 'Secret Key',
      placeholder: 'sk_live_... or sk_test_...',
      description: 'Stripe secret API key',
      group: 'authentication'
    },
    
    // Resource & Operation
    resource: {
      type: 'select',
      label: 'Resource',
      options: [
        { value: 'customer', label: 'Customer' },
        { value: 'charge', label: 'Charge' },
        { value: 'paymentIntent', label: 'Payment Intent' },
        { value: 'subscription', label: 'Subscription' },
        { value: 'invoice', label: 'Invoice' },
        { value: 'product', label: 'Product' },
        { value: 'price', label: 'Price' }
      ],
      default: 'customer',
      group: 'operation'
    },
    
    // Customer Operations
    customerOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Customer' },
        { value: 'update', label: 'Update Customer' },
        { value: 'get', label: 'Get Customer' },
        { value: 'getAll', label: 'Get All Customers' },
        { value: 'delete', label: 'Delete Customer' }
      ],
      default: 'getAll',
      showIf: { resource: 'customer' },
      group: 'operation'
    },

    // Charge Operations
    chargeOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Charge' },
        { value: 'get', label: 'Get Charge' },
        { value: 'getAll', label: 'Get All Charges' },
        { value: 'capture', label: 'Capture Charge' },
        { value: 'refund', label: 'Refund Charge' }
      ],
      default: 'create',
      showIf: { resource: 'charge' },
      group: 'operation'
    },
    
    // Payment Intent Operations
    paymentIntentOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Payment Intent' },
        { value: 'confirm', label: 'Confirm Payment Intent' },
        { value: 'cancel', label: 'Cancel Payment Intent' },
        { value: 'get', label: 'Get Payment Intent' },
        { value: 'getAll', label: 'Get All Payment Intents' }
      ],
      default: 'create',
      showIf: { resource: 'paymentIntent' },
      group: 'operation'
    },
    
    // Subscription Operations
    subscriptionOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Subscription' },
        { value: 'update', label: 'Update Subscription' },
        { value: 'cancel', label: 'Cancel Subscription' },
        { value: 'get', label: 'Get Subscription' },
        { value: 'getAll', label: 'Get All Subscriptions' }
      ],
      default: 'getAll',
      showIf: { resource: 'subscription' },
      group: 'operation'
    },
    
    // Invoice Operations
    invoiceOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Invoice' },
        { value: 'finalize', label: 'Finalize Invoice' },
        { value: 'pay', label: 'Pay Invoice' },
        { value: 'get', label: 'Get Invoice' },
        { value: 'getAll', label: 'Get All Invoices' }
      ],
      default: 'getAll',
      showIf: { resource: 'invoice' },
      group: 'operation'
    },
    
    // Product Operations
    productOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Product' },
        { value: 'update', label: 'Update Product' },
        { value: 'get', label: 'Get Product' },
        { value: 'getAll', label: 'Get All Products' }
      ],
      default: 'getAll',
      showIf: { resource: 'product' },
      group: 'operation'
    },
    
    // Price Operations
    priceOperation: {
      type: 'select',
      label: 'Operation',
      options: [
        { value: 'create', label: 'Create Price' },
        { value: 'get', label: 'Get Price' },
        { value: 'getAll', label: 'Get All Prices' }
      ],
      default: 'getAll',
      showIf: { resource: 'price' },
      group: 'operation'
    },

    // Customer Fields
    customerId: {
      type: 'string',
      label: 'Customer ID',
      placeholder: 'cus_...',
      showIf: { resource: ['customer', 'charge', 'paymentIntent', 'subscription', 'invoice'], customerOperation: ['update', 'get', 'delete'], chargeOperation: 'create', paymentIntentOperation: 'create', subscriptionOperation: ['create', 'getAll'], invoiceOperation: 'create' },
      group: 'customer'
    },
    
    email: {
      type: 'string',
      label: 'Email',
      placeholder: 'customer@example.com',
      showIf: { resource: 'customer', customerOperation: ['create', 'update'] },
      group: 'customer'
    },
    
    customerName: {
      type: 'string',
      label: 'Name',
      placeholder: 'John Doe',
      showIf: { resource: 'customer', customerOperation: ['create', 'update'] },
      group: 'customer'
    },
    
    customerPhone: {
      type: 'string',
      label: 'Phone',
      placeholder: '+1234567890',
      showIf: { resource: 'customer', customerOperation: ['create', 'update'] },
      group: 'customer'
    },
    
    description: {
      type: 'string',
      label: 'Description',
      placeholder: 'Customer description',
      showIf: { resource: ['customer', 'charge', 'paymentIntent', 'invoice'], customerOperation: ['create', 'update'], chargeOperation: 'create', paymentIntentOperation: 'create', invoiceOperation: 'create' },
      group: 'customer'
    },
    
    // Payment Fields
    amount: {
      type: 'number',
      label: 'Amount (cents)',
      placeholder: '1000',
      description: 'Amount in smallest currency unit (e.g., cents)',
      showIf: { resource: ['charge', 'paymentIntent'], chargeOperation: 'create', paymentIntentOperation: 'create' },
      group: 'payment'
    },
    
    currency: {
      type: 'select',
      label: 'Currency',
      options: [
        { value: 'usd', label: 'USD' },
        { value: 'eur', label: 'EUR' },
        { value: 'gbp', label: 'GBP' },
        { value: 'jpy', label: 'JPY' },
        { value: 'cad', label: 'CAD' },
        { value: 'aud', label: 'AUD' }
      ],
      default: 'usd',
      showIf: { resource: ['charge', 'paymentIntent', 'price'], chargeOperation: 'create', paymentIntentOperation: 'create', priceOperation: 'create' },
      group: 'payment'
    },
    
    source: {
      type: 'string',
      label: 'Source',
      placeholder: 'tok_... or card_...',
      description: 'Payment source token or card ID',
      showIf: { resource: 'charge', chargeOperation: 'create' },
      group: 'payment'
    },
    
    chargeId: {
      type: 'string',
      label: 'Charge ID',
      placeholder: 'ch_...',
      showIf: { resource: 'charge', chargeOperation: ['get', 'capture', 'refund'] },
      group: 'payment'
    },
    
    refundAmount: {
      type: 'number',
      label: 'Refund Amount (cents)',
      placeholder: 'Leave empty for full refund',
      showIf: { resource: 'charge', chargeOperation: 'refund' },
      group: 'payment'
    },
    
    paymentIntentId: {
      type: 'string',
      label: 'Payment Intent ID',
      placeholder: 'pi_...',
      showIf: { resource: 'paymentIntent', paymentIntentOperation: ['confirm', 'cancel', 'get'] },
      group: 'payment'
    },

    // Subscription Fields
    subscriptionId: {
      type: 'string',
      label: 'Subscription ID',
      placeholder: 'sub_...',
      showIf: { resource: 'subscription', subscriptionOperation: ['update', 'cancel', 'get'] },
      group: 'subscription'
    },
    
    priceId: {
      type: 'string',
      label: 'Price ID',
      placeholder: 'price_...',
      showIf: { resource: ['subscription', 'price'], subscriptionOperation: ['create', 'update'], priceOperation: 'get' },
      group: 'subscription'
    },
    
    trialPeriodDays: {
      type: 'number',
      label: 'Trial Period (days)',
      placeholder: '14',
      showIf: { resource: 'subscription', subscriptionOperation: 'create' },
      group: 'subscription'
    },
    
    cancelAtPeriodEnd: {
      type: 'toggle',
      label: 'Cancel at Period End',
      default: false,
      showIf: { resource: 'subscription', subscriptionOperation: 'update' },
      group: 'subscription'
    },
    
    // Invoice Fields
    invoiceId: {
      type: 'string',
      label: 'Invoice ID',
      placeholder: 'in_...',
      showIf: { resource: 'invoice', invoiceOperation: ['finalize', 'pay', 'get'] },
      group: 'invoice'
    },
    
    autoAdvance: {
      type: 'toggle',
      label: 'Auto Advance',
      default: true,
      description: 'Automatically finalize and attempt payment',
      showIf: { resource: 'invoice', invoiceOperation: 'create' },
      group: 'invoice'
    },
    
    // Product Fields
    productId: {
      type: 'string',
      label: 'Product ID',
      placeholder: 'prod_...',
      showIf: { resource: ['product', 'price'], productOperation: ['update', 'get'], priceOperation: ['create', 'getAll'] },
      group: 'product'
    },
    
    productName: {
      type: 'string',
      label: 'Product Name',
      placeholder: 'Premium Plan',
      showIf: { resource: 'product', productOperation: ['create', 'update'] },
      group: 'product'
    },
    
    active: {
      type: 'toggle',
      label: 'Active',
      default: true,
      showIf: { resource: 'product', productOperation: ['create', 'update'] },
      group: 'product'
    },
    
    // Price Fields
    unitAmount: {
      type: 'number',
      label: 'Unit Amount (cents)',
      placeholder: '1999',
      showIf: { resource: 'price', priceOperation: 'create' },
      group: 'price'
    },
    
    recurring: {
      type: 'toggle',
      label: 'Recurring',
      default: false,
      showIf: { resource: 'price', priceOperation: 'create' },
      group: 'price'
    },
    
    interval: {
      type: 'select',
      label: 'Billing Interval',
      options: [
        { value: 'day', label: 'Daily' },
        { value: 'week', label: 'Weekly' },
        { value: 'month', label: 'Monthly' },
        { value: 'year', label: 'Yearly' }
      ],
      default: 'month',
      showIf: { resource: 'price', priceOperation: 'create', recurring: true },
      group: 'price'
    },
    
    // Pagination
    limit: {
      type: 'number',
      label: 'Limit',
      default: 100,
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
    { id: 'customer', label: 'Customer', defaultOpen: true },
    { id: 'payment', label: 'Payment', defaultOpen: true },
    { id: 'subscription', label: 'Subscription', defaultOpen: true },
    { id: 'invoice', label: 'Invoice', defaultOpen: true },
    { id: 'product', label: 'Product', defaultOpen: true },
    { id: 'price', label: 'Price', defaultOpen: true },
    { id: 'pagination', label: 'Pagination', defaultOpen: false }
  ],
  
  examples: [
    {
      name: 'Create Customer',
      config: {
        resource: 'customer',
        customerOperation: 'create',
        email: 'customer@example.com',
        customerName: 'John Doe'
      }
    },
    {
      name: 'Create Payment Intent',
      config: {
        resource: 'paymentIntent',
        paymentIntentOperation: 'create',
        amount: 2000,
        currency: 'usd',
        customerId: 'cus_...'
      }
    },
    {
      name: 'Create Subscription',
      config: {
        resource: 'subscription',
        subscriptionOperation: 'create',
        customerId: 'cus_...',
        priceId: 'price_...'
      }
    }
  ]
};

export default stripeSchema;
