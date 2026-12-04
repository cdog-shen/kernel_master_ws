export function assetUrl(path: string): string {
  return `${__REANT_BASEPATH__.replace(/\/$/, '')}/${path.replace(/^\/+/, '')}`;
}
