import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decideBudget, handleBudgetMessage, disableBilling } from '../src/budget.js';

const quiet = { info() {}, warn() {}, error() {} };

describe('decideBudget', () => {
  it('disables billing only when cost reaches the budget', () => {
    assert.equal(decideBudget({ costAmount: 0.4, budgetAmount: 1 }).disable, false);
    assert.equal(decideBudget({ costAmount: 0.99, budgetAmount: 1 }).disable, false);
    assert.equal(decideBudget({ costAmount: 1, budgetAmount: 1 }).disable, true);
    assert.equal(decideBudget({ costAmount: 3.2, budgetAmount: 1, currencyCode: 'EUR' }).disable, true);
  });
  it('ignores malformed notifications', () => {
    for (const m of [null, {}, { costAmount: 'x', budgetAmount: 1 }, { costAmount: 5 }, { costAmount: 5, budgetAmount: 0 }]) assert.equal(decideBudget(m).disable, false);
  });
});

describe('disableBilling', () => {
  it('detaches the billing account with an empty billingAccountName', async () => {
    const calls = [];
    const request = async (o) => { calls.push(o); return { data: { billingEnabled: true } }; };
    const r = await handleBudgetMessage({ costAmount: 2, budgetAmount: 1 }, { projectId: 'appero-store', request, log: quiet });
    assert.equal(r.disabled, true);
    assert.equal(calls[1].method, 'PUT'); assert.match(calls[1].url, /projects\/appero-store\/billingInfo$/); assert.deepEqual(calls[1].data, { billingAccountName: '' });
  });
  it('does nothing below budget or when billing is already off', async () => {
    const calls = [];
    const request = async (o) => { calls.push(o); return { data: { billingEnabled: false } }; };
    assert.equal((await handleBudgetMessage({ costAmount: 0.1, budgetAmount: 1 }, { projectId: 'p', request, log: quiet })).disabled, false);
    assert.equal(calls.length, 0);
    assert.equal((await disableBilling({ projectId: 'p', request, log: quiet })).changed, false);
    assert.equal(calls.length, 1);
  });
});
