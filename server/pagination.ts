import type { Brief } from './usage';

export function pageBrief(
  brief: Brief,
  requested: number,
  category: string | null,
) {
  const size = brief.service ? 7 : 5;
  const total = brief.service ? brief.daily.length : brief.byService.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(requested, pages);
  const start = (page - 1) * size;
  const end = Math.min(start + size, total);
  return {
    ...brief,
    category,
    byService: brief.service
      ? brief.byService
      : brief.byService.slice(start, end),
    daily: brief.service ? [...brief.daily].reverse().slice(start, end) : [],
    pagination: { page, pages, total, first: total ? start + 1 : 0, last: end },
  };
}
export type PagedBrief = ReturnType<typeof pageBrief>;
