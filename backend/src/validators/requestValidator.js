import { z } from 'zod';

export const createRequestSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(5, 'Description must be at least 5 characters'),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  category: z.string().min(1, 'Category is required'),
  priority: z.enum(['Low', 'Medium', 'High']).optional().default('Medium'),
  attachmentUrl: z.string().optional(),
});

export const principalReviewSchema = z
  .object({
    status: z.enum([
      'APPROVED_PRINCIPAL',
      'PARTIAL_APPROVED_PRINCIPAL',
      'REJECTED_PRINCIPAL',
      'CLARIFICATION_REQUESTED',
    ]),
    approvedAmount: z.coerce.number().positive().optional(),
    comment: z.string().optional(),
    clarificationQuestion: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.status === 'REJECTED_PRINCIPAL' && (!data.comment || data.comment.trim() === '')) {
        return false;
      }
      if (
        data.status === 'CLARIFICATION_REQUESTED' &&
        (!data.clarificationQuestion || data.clarificationQuestion.trim() === '')
      ) {
        return false;
      }
      return true;
    },
    {
      message:
        'Comment is required when rejecting, or question is required when asking clarification.',
      path: ['comment'],
    }
  );

export const financeReviewSchema = z
  .object({
    status: z.enum([
      'APPROVED_FINANCE',
      'PARTIAL_APPROVED_FINANCE',
      'REJECTED_FINANCE',
      'CLARIFICATION_REQUESTED',
    ]),
    approvedAmount: z.coerce.number().positive().optional(),
    comment: z.string().optional(),
    clarificationQuestion: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.status === 'REJECTED_FINANCE' && (!data.comment || data.comment.trim() === '')) {
        return false;
      }
      if (
        data.status === 'CLARIFICATION_REQUESTED' &&
        (!data.clarificationQuestion || data.clarificationQuestion.trim() === '')
      ) {
        return false;
      }
      return true;
    },
    {
      message:
        'Comment is required when rejecting, or question is required when asking clarification.',
      path: ['comment'],
    }
  );

export const respondClarificationSchema = z.object({
  clarificationAnswer: z.string().min(2, 'Clarification response answer is required'),
});

export const issueChequeSchema = z.object({
  chequeNumber: z.string().min(1, 'Cheque number is required'),
  bankName: z.string().min(2, 'Bank name is required'),
  issueDate: z.string().optional(),
  amount: z.coerce.number().positive().optional(),
});

export const settleExpenseSchema = z.object({
  receiptUrl: z.string().optional(),
  notes: z.string().optional(),
});

export const principalEditSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(5, 'Description must be at least 5 characters'),
  requestedAmount: z.coerce.number().positive('Requested amount must be positive'),
  priority: z.enum(['Low', 'Medium', 'High']).optional().default('Medium'),
  comment: z.string().optional(),
});

export const financeEditSchema = z.object({
  approvedAmount: z.coerce.number().positive('Approved amount must be positive'),
  comment: z.string().optional(),
});
