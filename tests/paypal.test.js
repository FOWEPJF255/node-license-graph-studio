import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrderBody, paypalRequest, verifyCapture } from '../server/paypal.js';

const quote = { sceneId: 'harbor-night', payload: '{"version":1}', amountCents: 649, currency: 'USD' };
const captured = { status: 'COMPLETED', purchase_units: [{ custom_id: quote.payload, payments: { captures: [{ id: 'CAPTURE-1', status: 'COMPLETED', amount: { currency_code: 'USD', value: '6.49' } }] } }] };

function hangingFetcher(_url, options = {}) {
  return new Promise((_resolve, reject) => {
    const signal = options.signal;
    assert.ok(signal, 'expected AbortSignal on PayPal request');
    const fail = () => reject(signal.reason || new DOMException('The operation was aborted', 'TimeoutError'));
    if (signal.aborted) {
      fail();
      return;
    }
    // Keep a ref'd timer so node:test does not exit before AbortSignal.timeout fires.
    const timer = setTimeout(fail, 100);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      fail();
    }, { once: true });
  });
}

test('Sandbox order freezes the quote, currency and return URLs', () => {
  const body = createOrderBody(quote, 'http://127.0.0.1:5173');
  assert.equal(body.intent, 'CAPTURE');
  assert.equal(body.purchase_units[0].amount.value, '6.49');
  assert.equal(body.purchase_units[0].custom_id, quote.payload);
  assert.equal(body.payment_source.paypal.experience_context.user_action, 'PAY_NOW');
});

test('entitlement only follows a complete matching capture', () => {
  assert.equal(verifyCapture(captured, quote), true);
  assert.equal(verifyCapture({ ...captured, status: 'APPROVED' }, quote), false);
  assert.equal(verifyCapture({ ...captured, purchase_units: [{ ...captured.purchase_units[0], custom_id: 'tampered' }] }, quote), false);
  assert.equal(verifyCapture({ ...captured, purchase_units: [{ ...captured.purchase_units[0], payments: { captures: [{ ...captured.purchase_units[0].payments.captures[0], status: 'PENDING' }] } }] }, quote), false);
  assert.equal(verifyCapture(captured, { ...quote, amountCents: 199 }), false);
});

test('PayPal access-token timeout exits wait with a clear error', async () => {
  process.env.PAYPAL_CLIENT_ID = 'sandbox-client';
  process.env.PAYPAL_CLIENT_SECRET = 'sandbox-secret';
  await assert.rejects(
    paypalRequest('/v2/checkout/orders', { method: 'POST', body: {}, fetcher: hangingFetcher, timeoutMs: 20 }),
    /PayPal Sandbox 访问令牌请求超时（20ms）/
  );
});
