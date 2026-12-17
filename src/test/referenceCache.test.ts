import { describe, expect, it, vi } from 'vitest';
import { getOrLoadReference, invalidateReferenceCache } from '../core/referenceCache';

describe('Reference Cache (TTL & Scoped Invalidation)', () => {
  it('returns cached value within TTL and isolates separate client scopes', async () => {
    const clientA = {};
    const clientB = {};
    const loaderA = vi.fn(async () => ['Unit A']);
    const loaderB = vi.fn(async () => ['Unit B']);

    const firstA = await getOrLoadReference(clientA, 'units:active', loaderA, 60_000);
    const secondA = await getOrLoadReference(clientA, 'units:active', loaderA, 60_000);
    const firstB = await getOrLoadReference(clientB, 'units:active', loaderB, 60_000);

    expect(firstA).toEqual(['Unit A']);
    expect(secondA).toEqual(['Unit A']);
    expect(firstB).toEqual(['Unit B']);
    expect(loaderA).toHaveBeenCalledTimes(1);
    expect(loaderB).toHaveBeenCalledTimes(1);
  });

  it('invalidates matching key prefix and reloads fresh data', async () => {
    const client = {};
    let version = 1;
    const loader = vi.fn(async () => `rules-v${version++}`);

    expect(await getOrLoadReference(client, 'rules:published', loader, 60_000)).toBe('rules-v1');
    expect(await getOrLoadReference(client, 'rules:published', loader, 60_000)).toBe('rules-v1');
    expect(loader).toHaveBeenCalledTimes(1);

    invalidateReferenceCache(client, 'rules:');
    expect(await getOrLoadReference(client, 'rules:published', loader, 60_000)).toBe('rules-v2');
    expect(loader).toHaveBeenCalledTimes(2);
  });
});
