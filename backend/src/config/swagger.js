const swaggerSpec = {
  openapi: '3.0.0',
  info: {
    title: 'Petty Cash Management System API',
    version: '1.0.0',
    description:
      'REST API documentation for the Petty Cash Management System (Phase 2 - Full Workflow).',
  },
  servers: [
    {
      url: '/api',
      description: 'API Root url',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/auth/login': {
      post: {
        summary: 'Login to application',
        tags: ['Authentication'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string' },
                  password: { type: 'string' },
                },
                required: ['email', 'password'],
              },
            },
          },
        },
        responses: { 200: { description: 'Success' } },
      },
    },
    '/requests': {
      post: {
        summary: 'Submit cash request (Staff)',
        tags: ['Workflow Requests'],
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Created' } },
      },
      get: {
        summary: 'List requests (scoped)',
        tags: ['Workflow Requests'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Success' } },
      },
    },
    '/requests/{id}/principal-review': {
      post: {
        summary: 'Principal Review (Full Approve, Partial Approve, Reject, Clarification)',
        tags: ['Workflow Requests'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Updated' } },
      },
    },
    '/requests/{id}/finance-review': {
      post: {
        summary: 'Finance Review (Full Approve, Partial Approve, Reject, Clarification)',
        tags: ['Workflow Requests'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Updated' } },
      },
    },
    '/requests/{id}/issue-cheque': {
      post: {
        summary: 'Issue Cheque for Approved Request (Finance)',
        tags: ['Cheque & Wallet'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Cheque Issued' } },
      },
    },
    '/requests/{id}/credit-wallet': {
      post: {
        summary: 'Clear Cheque and Credit User Wallet',
        tags: ['Cheque & Wallet'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Wallet Credited' } },
      },
    },
    '/requests/{id}/settle-expense': {
      post: {
        summary: 'Settle Expense against Wallet Balance (Staff)',
        tags: ['Cheque & Wallet'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Expense Settled' } },
      },
    },
    '/users/wallet': {
      get: {
        summary: 'Get logged-in user wallet details',
        tags: ['User Wallet'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Wallet details' } },
      },
    },
    '/users/wallet/ledger': {
      get: {
        summary: 'Get logged-in user wallet ledger audit history',
        tags: ['User Wallet'],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Ledger list' } },
      },
    },
  },
};

export default swaggerSpec;
