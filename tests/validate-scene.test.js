import test from 'node:test';
import assert from 'node:assert/strict';
import { validateScene } from '../src/validate-scene.js';

const validScene = () => ({
  id: 'sample',
  version: 1,
  title: 'Sample',
  objects: [
    { id: 'obj-a', name: 'A', assetIds: ['tex-1'] },
    { id: 'obj-b', name: 'B', assetIds: ['tex-1', 'sfx-1'] }
  ],
  assets: [
    { id: 'tex-1', name: 'Texture', type: 'texture', usedBy: ['obj-a', 'obj-b'], license: { status: 'unknown', reviewed: false } },
    { id: 'sfx-1', name: 'SFX', type: 'audio', usedBy: ['obj-b'], license: { status: 'unknown', reviewed: false } }
  ]
});

test('validateScene accepts a consistent scene', () => {
  const scene = validScene();
  validateScene(scene);
  assert.equal(scene.version, 1);
});

test('validateScene rejects duplicate object ids', () => {
  const scene = validScene();
  scene.objects.push({ id: 'obj-a', name: 'Dup', assetIds: ['tex-1'] });
  assert.throws(() => validateScene(scene), /重复/);
});

test('validateScene rejects duplicate asset ids', () => {
  const scene = validScene();
  scene.assets.push({ id: 'tex-1', name: 'Dup', type: 'texture', usedBy: ['obj-a'], license: { status: 'unknown', reviewed: false } });
  assert.throws(() => validateScene(scene), /重复/);
});

test('validateScene rejects non-array assetIds', () => {
  const scene = validScene();
  scene.objects[0].assetIds = 'tex-1';
  assert.throws(() => validateScene(scene), /assetIds 必须为数组/);
});

test('validateScene rejects missing asset references', () => {
  const scene = validScene();
  scene.objects[0].assetIds = ['missing-asset'];
  assert.throws(() => validateScene(scene), /不存在的资源/);
});

test('validateScene rejects one-way object-to-asset links', () => {
  const scene = validScene();
  scene.assets[0].usedBy = ['obj-a'];
  assert.throws(() => validateScene(scene), /双向引用不一致/);
});

test('validateScene rejects one-way asset-to-object links', () => {
  const scene = validScene();
  scene.objects[1].assetIds = ['sfx-1'];
  assert.throws(() => validateScene(scene), /双向引用不一致/);
});
