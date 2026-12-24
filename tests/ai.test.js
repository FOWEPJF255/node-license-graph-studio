import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeLicense } from '../server/ai.js';

const source = 'You may use the asset in non-commercial games. Redistribution of the raw asset is prohibited.';
test('AI extraction stays a draft and requires verbatim evidence', async () => {
  const fetcher = async () => ({ ok: true, json: async () => ({ message: { content: JSON.stringify({ commercialGame: false, redistribution: false, confidence: 'high', evidence: 'non-commercial games', explanation: '仅允许非商业用途' }) } }) });
  const result = await analyzeLicense(source, fetcher);
  assert.equal(result.reviewed, false);
  assert.equal(result.commercialGame, false);
  assert.equal(result.redistribution, false);
});
test('invented evidence is rejected', async () => {
  const fetcher = async () => ({ ok: true, json: async () => ({ message: { content: JSON.stringify({ commercialGame: true, redistribution: true, confidence: 'high', evidence: 'unlimited commercial license', explanation: '' }) } }) });
  await assert.rejects(analyzeLicense(source, fetcher), /证据/);
});

test('ollama request timeout exits wait with a clear error', async () => {
  const fetcher = (_url, options = {}) => new Promise((_resolve, reject) => {
    const signal = options.signal;
    assert.ok(signal, 'expected AbortSignal on Ollama request');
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
  await assert.rejects(analyzeLicense(source, fetcher, { timeoutMs: 20 }), /本地 Ollama 请求超时（20ms）/);
});
