import type { MediaAsset } from '../../shared/types';
import type { MediaCacheEntry } from './CompositorPreview';

export const STUDIO_BACKDROP_URL = '/src/assets/images/scene_studio_backdrop_1795905368368.jpg';

export const SCENE_PHOTO_BY_ASSET_ID: Record<string, string> = {
  asset_scene_orbital: '/src/assets/images/scene_orbital_dawn_1795905367599.jpg',
  asset_scene_ridge: '/src/assets/images/scene_signal_ridge_1795905367796.jpg',
  asset_scene_vault: '/src/assets/images/scene_kinetic_core_1795905367853.jpg',
  asset_intro_slate: '/src/assets/images/scene_studio_backdrop_1795905368368.jpg',
};

export const SCENE_PHOTO_BY_MOTION: Record<string, string> = {
  orbital: '/src/assets/images/scene_orbital_dawn_1795905367599.jpg',
  horizon: '/src/assets/images/scene_signal_ridge_1795905367796.jpg',
  pulse: '/src/assets/images/scene_kinetic_core_1795905367853.jpg',
  grid: '/src/assets/images/scene_studio_backdrop_1795905368368.jpg',
};

export function resolveAssetPhotoUrl(asset: MediaAsset | undefined): string | undefined {
  if (!asset) return undefined;
  if (asset.sourceUrl && asset.category !== 'audio' && asset.category !== 'sfx') {
    return asset.sourceUrl;
  }
  if (SCENE_PHOTO_BY_ASSET_ID[asset.id]) {
    return SCENE_PHOTO_BY_ASSET_ID[asset.id];
  }
  if (asset.sceneMotion && SCENE_PHOTO_BY_MOTION[asset.sceneMotion]) {
    return SCENE_PHOTO_BY_MOTION[asset.sceneMotion];
  }
  return undefined;
}

export function preloadScenePhotos(
  assets: MediaAsset[],
  cache: Map<string, MediaCacheEntry>,
  onLoaded: () => void
): void {
  const urlsToLoad = new Map<string, string>();
  urlsToLoad.set('__studio_backdrop__', STUDIO_BACKDROP_URL);

  for (const asset of assets) {
    const url = resolveAssetPhotoUrl(asset);
    if (url) {
      urlsToLoad.set(asset.id, url);
    }
  }

  urlsToLoad.forEach((url, key) => {
    const existing = cache.get(key);
    if (existing?.image) return;
    const img = new Image();
    img.onload = () => onLoaded();
    img.src = url;
    cache.set(key, { image: img });
  });
}
