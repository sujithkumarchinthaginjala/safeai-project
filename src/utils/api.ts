/**
 * @file Client API fetch utility.
 * @module utils/api
 *
 * Wraps the browser `fetch` API for JSON endpoints, surfacing server-provided
 * error messages and supporting request cancellation via `AbortSignal`.
 */

/** Fetches JSON from a backend endpoint and throws with the server error message on failure. */
export async function readJson<T>(
  path: string,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch(path, { signal });
  if (!response.ok)
    throw new Error(
      (await response.json()).error ?? 'Could not load the brief.',
    );
  return response.json();
}
