import * as THREE from 'three';

/** Normalize a Three.js mesh material or material array without dropping extra slots. */
export function getMaterials(material) {
  if (!material) return [];
  return Array.isArray(material) ? material.filter(Boolean) : [material];
}

/**
 * Extract graph objects and shared material assets using world transforms
 * and preserving all material slots on multi-material meshes.
 */
export function extractImportedSceneData(root, title, id = `import-${Date.now()}`) {
  root.updateMatrixWorld(true);
  const objects = [];
  const assetMap = new Map();
  const worldPos = new THREE.Vector3();
  let index = 0;

  root.traverse(node => {
    if (!node.isMesh) return;
    const objId = `mesh-${++index}`;
    node.getWorldPosition(worldPos);
    const materials = getMaterials(node.material);
    const slotMaterials = materials.length ? materials : [null];
    const assetIds = [];

    for (const mat of slotMaterials) {
      const assetId = `material-${mat?.uuid || 'default'}`;
      const assetName = mat?.name || `材质 ${assetMap.size + 1}`;
      if (!assetIds.includes(assetId)) assetIds.push(assetId);
      if (!assetMap.has(assetId)) {
        assetMap.set(assetId, {
          id: assetId,
          name: assetName,
          type: 'texture',
          usedBy: [],
          license: { status: 'unknown', reviewed: false }
        });
      }
      const asset = assetMap.get(assetId);
      if (!asset.usedBy.includes(objId)) asset.usedBy.push(objId);
    }

    objects.push({
      id: objId,
      name: node.name || `物体 ${index}`,
      kind: 'mesh',
      position: worldPos.toArray(),
      assetIds
    });
  });

  if (!objects.length) throw new Error('GLB 中没有可分析的网格物体。');
  return { id, version: 1, title, objects, assets: [...assetMap.values()] };
}

/**
 * Snapshot a mesh's original world matrix before any viewport preview scaling/centering.
 */
export function captureWorldMatrix(mesh) {
  mesh.updateWorldMatrix(true, false);
  return mesh.matrixWorld.clone();
}

/**
 * Clone a mesh and apply its captured original world transform so preview
 * normalization cannot pollute exported geometry.
 */
export function applyCapturedWorldTransform(clone, capturedMatrix) {
  if (!capturedMatrix) return clone;
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  capturedMatrix.decompose(position, quaternion, scale);
  clone.position.copy(position);
  clone.quaternion.copy(quaternion);
  clone.scale.copy(scale);
  clone.updateMatrix();
  clone.updateWorldMatrix(false, true);
  return clone;
}

/**
 * Clone single or multi-material slots and optionally swap replacement texture.
 */
export function cloneMaterialsForExport(baseMaterial, { shouldReplace = false, replacementTexture = null } = {}) {
  const apply = source => {
    const mat = source.clone();
    mat.emissive = new THREE.Color('#000000');
    mat.emissiveIntensity = 0;
    if (shouldReplace && replacementTexture) {
      mat.map = replacementTexture;
      mat.color?.set?.('#ffffff');
      mat.needsUpdate = true;
    }
    return mat;
  };
  if (Array.isArray(baseMaterial)) return baseMaterial.map(apply);
  return baseMaterial ? apply(baseMaterial) : baseMaterial;
}
