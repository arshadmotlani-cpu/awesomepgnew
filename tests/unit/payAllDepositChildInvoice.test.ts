/**
 * Regression: room-change "pay all" recorded the deposit in the ledger but left the
 * separate deposit invoice open, so the same deposit could be paid and recorded again.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const src = readFileSync(join(process.cwd(), 'src/services/invoicePayment.ts'), 'utf8');

describe('pay-all deposit line', () => {
  it('settles the deposit invoice it points at', () => {
    const branch = src.slice(
      src.indexOf("if (line.kind === 'deposit' && bookingId)"),
      src.indexOf("if (line.sourceTable === 'financial_invoices' && line.sourceId) {\n    const result"),
    );
    assert.match(branch, /recordDepositCollected/);
    assert.match(
      branch,
      /line\.sourceTable === 'financial_invoices' && line\.sourceId[\s\S]*markDepositChildInvoicePaid\(line\.sourceId, amountPaise\)/,
    );
  });

  it('marks status only, without a second ledger entry, and leaves closed invoices alone', () => {
    const helper = src.slice(
      src.indexOf('async function markDepositChildInvoicePaid'),
      src.indexOf('export async function allocateInvoicePayment'),
    );
    assert.match(helper, /\['paid', 'cancelled', 'refunded'\]\.includes\(child\.status\)/);
    assert.doesNotMatch(helper, /recordDepositCollected|depositLedger/);
  });
});
