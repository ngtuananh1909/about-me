/**
 * Lower-case, accent-free text for matching, so "ung dung" finds "Ứng dụng".
 * Unicode normalisation first, so precomposed and decomposed Vietnamese letters compare equal.
 * Vietnamese "đ" has no combining mark to strip, so it is mapped to "d" explicitly.
 */
export function normalizeForSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}
