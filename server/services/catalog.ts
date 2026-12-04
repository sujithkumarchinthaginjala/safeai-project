/**
 * @file Service catalog grouping and metadata builder.
 * @module server/services/catalog
 *
 * Organizes observed service IDs into editorial functional categories
 * (access, finance, discovery, delivery) alongside display names, descriptions,
 * and sorted region lists, placing any unmapped services under `other`.
 */

// The source has no category field. These editorial labels organize the observed IDs.
const definitions = [
  {
    id: 'access',
    title: 'Access & routing',
    members: [
      ['auth-api', 'Authentication API', 'Authentication requests'],
      ['web-gateway', 'Web gateway', 'Incoming web traffic'],
    ],
  },
  {
    id: 'finance',
    title: 'Payments & ledger',
    members: [
      ['payments-api', 'Payments API', 'Payment processing'],
      ['ledger', 'Ledger', 'Ledger operations'],
    ],
  },
  {
    id: 'discovery',
    title: 'Search & reporting',
    members: [
      ['search', 'Search', 'Search queries'],
      ['reports', 'Reports', 'Report generation'],
    ],
  },
  {
    id: 'delivery',
    title: 'Media & messaging',
    members: [
      ['media-resize', 'Media resize', 'Media resizing'],
      ['notifications', 'Notifications', 'Notification delivery'],
    ],
  },
] as const;

export function serviceCatalog(sources: { service: string; region: string }[]) {
  const ids = [...new Set(sources.map((s) => s.service))].sort();
  function entry(id: string, title: string, purpose: string) {
    return {
      id,
      title,
      purpose,
      regions: [
        ...new Set(
          sources.filter((s) => s.service === id).map((s) => s.region),
        ),
      ].sort(),
    };
  }
  const groups = definitions
    .map((group) => ({
      id: String(group.id),
      title: String(group.title),
      services: group.members
        .filter(([id]) => ids.includes(id))
        .map(([id, title, purpose]) => entry(id, title, purpose)),
    }))
    .filter((group) => group.services.length);
  const known = new Set(groups.flatMap((g) => g.services.map((s) => s.id)));
  const other = ids.filter((id) => !known.has(id));
  if (other.length)
    groups.push({
      id: 'other',
      title: 'Other services',
      services: other.map((id) => entry(id, id, 'Service usage')),
    });
  return groups;
}
export type Catalog = ReturnType<typeof serviceCatalog>;
