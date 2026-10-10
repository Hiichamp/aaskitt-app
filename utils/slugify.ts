/**
 * Slug utility for generating clean, SEO-friendly URLs.
 */
export function slugify(text: string | null | undefined, fallback = 'item'): string {
  if (!text || typeof text !== 'string') return fallback;

  const cleaned = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // remove accent marks
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')   // remove special chars
    .replace(/[\s_-]+/g, '-')        // replace spaces with hyphens
    .replace(/^-+|-+$/g, '');       // trim hyphens

  return cleaned.substring(0, 60).replace(/-+$/, '') || fallback;
}

export function getCommunityUrl(groupSlugOrId?: string, postSlugOrId?: string): string {
  const base = '/community';
  if (!groupSlugOrId) return base;
  if (!postSlugOrId) return `${base}/${groupSlugOrId}`;
  return `${base}/${groupSlugOrId}/${postSlugOrId}`;
}
