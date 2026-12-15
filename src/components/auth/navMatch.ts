/**
 * Segment-aware active route matcher for Production sidebar navigation.
 * Prevents prefix collisions such as `/pengajuan-saya` matching `/pengajuan-saya/baru`.
 */
export function isProductionNavItemActive(itemTo: string, pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (itemTo === '/') {
    return normalized === '/';
  }
  if (itemTo === '/pengajuan-saya') {
    return normalized === '/pengajuan-saya' || normalized.startsWith('/pengajuan/');
  }
  return normalized === itemTo || normalized.startsWith(`${itemTo}/`);
}
