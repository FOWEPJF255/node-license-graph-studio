import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  extractImportedSceneData,
  captureWorldMatrix,
  applyCapturedWorldTransform,
  cloneMaterialsForExport
} from '../src/scene-geometry.js';

test('extractImportedSceneData preserves parent translation world distance', () => {
  const root = new THREE.Group();
  const meshA = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ name: 'MatA' })
  );
  meshA.name = 'MeshA';
  root.add(meshA);

  const parent = new THREE.Group();
  parent.position.set(10, 0, 0);
  const meshB = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ name: 'MatB' })
  );
  meshB.name = 'MeshB';
  meshB.position.set(1, 0, 0);
  parent.add(meshB);
  root.add(parent);

  const sceneData = extractImportedSceneData(root, 'parent-translation.glb', 'test-scene');
  assert.equal(sceneData.objects.length, 2);
  const dist = Math.abs(sceneData.objects[1].position[0] - sceneData.objects[0].position[0]);
  assert.ok(Math.abs(dist - 11) < 1e-6, `expected world distance 11, got ${dist}`);
});

test('extractImportedSceneData retains all material slots on multi-material meshes', () => {
  const root = new THREE.Group();
  const mat1 = new THREE.MeshStandardMaterial({ name: 'HullMetal' });
  const mat2 = new THREE.MeshStandardMaterial({ name: 'GlassTrim' });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [mat1, mat2]);
  mesh.name = 'DualMat';
  root.add(mesh);

  const sceneData = extractImportedSceneData(root, 'dual-mat.glb', 'dual-scene');
  assert.equal(sceneData.assets.length, 2);
  assert.equal(sceneData.objects[0].assetIds.length, 2);
  for (const asset of sceneData.assets) {
    assert.deepEqual(asset.usedBy, ['mesh-1']);
  }
});

test('captured world transform isolates export from viewport preview scaling', () => {
  const root = new THREE.Group();
  const parent = new THREE.Group();
  parent.position.set(10, 0, 0);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ name: 'Mat' })
  );
  mesh.position.set(1, 0, 0);
  parent.add(mesh);
  root.add(parent);

  const captured = captureWorldMatrix(mesh);

  // Simulate destructive viewport normalization on the preview tree.
  root.scale.multiplyScalar(0.25);
  root.position.set(-2, 0, 0);
  root.updateMatrixWorld(true);

  const exportClone = mesh.clone();
  applyCapturedWorldTransform(exportClone, captured);
  const pos = new THREE.Vector3();
  exportClone.getWorldPosition(pos);
  assert.ok(Math.abs(pos.x - 11) < 1e-6, `expected restored world x=11, got ${pos.x}`);
});

test('cloneMaterialsForExport preserves material arrays without dropping extra slots', () => {
  const mat1 = new THREE.MeshStandardMaterial({ name: 'Slot0' });
  const mat2 = new THREE.MeshStandardMaterial({ name: 'Slot1' });
  const cloned = cloneMaterialsForExport([mat1, mat2]);
  assert.ok(Array.isArray(cloned));
  assert.equal(cloned.length, 2);
  assert.notEqual(cloned[0], mat1);
  assert.notEqual(cloned[1], mat2);
  assert.equal(cloned[0].name, 'Slot0');
  assert.equal(cloned[1].name, 'Slot1');
});
