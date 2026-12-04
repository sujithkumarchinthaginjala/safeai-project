/**
 * @file Framework-agnostic API request handler for catalog and usage routes.
 * @module server/services/api
 *
 * Centralizes query validation, filtering, brief construction, and pagination
 * so both the local Express server (`server/app.ts`) and the Netlify Function
 * (`netlify/functions/api.ts`) share identical behavior and error responses.
 */

import { serviceCatalog } from './catalog';
import { pageBrief } from './pagination';
import { buildBrief, cleanUsage } from './usage';

export type ApiResponse = {
  status: number;
  body: unknown;
};

/** Creates a reusable API dispatcher from raw usage snapshot input. */
export function createApiHandler(input: unknown) {
  const data = cleanUsage(input);
  const catalog = serviceCatalog(data.sources);

  function usage(params: URLSearchParams): ApiResponse {
    const single = (name: string): string | string[] | undefined => {
      const values = params.getAll(name);
      if (values.length === 0) return undefined;
      return values.length === 1 ? values[0] : values;
    };

    const service = single('service');
    const period = single('period') ?? 'week';
    const category = single('category');
    const page = single('page');

    const group =
      typeof category === 'string'
        ? catalog.find((g) => g.id === category)
        : undefined;
    if (category !== undefined && (!group || service !== undefined)) {
      return {
        status: 400,
        body: { error: 'Choose one known category or one service.' },
      };
    }
    if (
      page !== undefined &&
      (typeof page !== 'string' ||
        !/^[1-9]\d*$/.test(page) ||
        !Number.isSafeInteger(Number(page)))
    ) {
      return {
        status: 400,
        body: { error: 'Page must be a positive whole number.' },
      };
    }
    if (period !== 'week' && period !== 'all') {
      return {
        status: 400,
        body: { error: 'Choose a period of week or all.' },
      };
    }
    if (
      service !== undefined &&
      (typeof service !== 'string' ||
        !data.sources.some((s) => s.service === service))
    ) {
      return {
        status: 400,
        body: {
          error: 'Unknown service. Clear the filter to see all services.',
        },
      };
    }

    const brief = buildBrief(
      data,
      service ?? null,
      period,
      group?.services.map((s) => s.id),
    );
    return {
      status: 200,
      body:
        page === undefined
          ? brief
          : pageBrief(brief, Number(page), group?.id ?? null),
    };
  }

  function handle(pathname: string, params: URLSearchParams): ApiResponse {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    if (normalized === '/api/catalog') return { status: 200, body: catalog };
    if (normalized === '/api/usage') return usage(params);
    return { status: 404, body: { error: 'Unknown API route.' } };
  }

  return { catalog, data, handle };
}
