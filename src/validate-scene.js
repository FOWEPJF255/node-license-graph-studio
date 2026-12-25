/** Validate scene graph structure and bidirectional asset/object references. */
export function validateScene(scene) {
  if (!scene || !Array.isArray(scene.objects) || !Array.isArray(scene.assets) || !scene.id || !scene.title) {
    throw new Error('JSON 缺少 scene、objects 或 assets 字段。');
  }

  const objectIds = new Set();
  for (const object of scene.objects) {
    if (!object?.id) throw new Error('场景物体缺少 id。');
    if (objectIds.has(object.id)) throw new Error(`场景物体 id 重复：${object.id}`);
    objectIds.add(object.id);
  }

  const assetIds = new Set();
  for (const asset of scene.assets) {
    if (!asset?.id) throw new Error('资源缺少 id。');
    if (assetIds.has(asset.id)) throw new Error(`资源 id 重复：${asset.id}`);
    assetIds.add(asset.id);
  }

  for (const object of scene.objects) {
    if (!Array.isArray(object.assetIds)) throw new Error(`物体 ${object.id} 的 assetIds 必须为数组。`);
    for (const assetId of object.assetIds) {
      if (!assetIds.has(assetId)) throw new Error(`物体 ${object.id} 引用了不存在的资源：${assetId}`);
    }
  }

  for (const asset of scene.assets) {
    if (!Array.isArray(asset.usedBy)) throw new Error(`资源 ${asset.id} 的 usedBy 必须为数组。`);
    for (const objectId of asset.usedBy) {
      if (!objectIds.has(objectId)) throw new Error('资源依赖引用了不存在的场景物体。');
    }
  }

  for (const object of scene.objects) {
    for (const assetId of object.assetIds) {
      const asset = scene.assets.find(item => item.id === assetId);
      if (!asset.usedBy.includes(object.id)) {
        throw new Error(`物体 ${object.id} 与资源 ${assetId} 的双向引用不一致。`);
      }
    }
  }

  for (const asset of scene.assets) {
    for (const objectId of asset.usedBy) {
      const object = scene.objects.find(item => item.id === objectId);
      if (!object.assetIds.includes(asset.id)) {
        throw new Error(`资源 ${asset.id} 与物体 ${objectId} 的双向引用不一致。`);
      }
    }
  }

  scene.version ||= 1;
}
