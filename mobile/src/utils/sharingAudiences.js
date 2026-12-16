// Town always requires a tap, even when it is the only reachable audience.
export function initialVisibility({ community, friends }) {
  if (community?.id) return ['neighborhood'];
  if (friends.count > 0) return ['close_friends'];
  return [];
}

// Old posts and drafts can have just the singular field. Keep the order the
// member chose, even if the memberships endpoint returns a different order.
export function communityIdsForPost({ communityIds, communityId } = {}) {
  if (Array.isArray(communityIds)) return [...new Set(communityIds)];
  return communityId ? [communityId] : [];
}

export function neighborhoodCountLabel(item) {
  const count = communityIdsForPost(item).length;
  return count > 1 ? `${count} neighborhoods` : 'Neighborhood';
}

export function sameNeighborhoods(left, right) {
  const before = new Set(communityIdsForPost(left));
  const after = communityIdsForPost(right);
  return before.size === after.length && after.every(id => before.has(id));
}

export function audienceNames(visibility, communityNames, townName) {
  const neighborhoods = Array.isArray(communityNames) ? communityNames : [communityNames || 'Neighborhood'];
  const labels = {
    close_friends: 'Friends',
    neighborhood: neighborhoods.length > 2 ? `${neighborhoods.length} neighborhoods` : neighborhoods,
    town: townName ? `Town (${townName})` : 'Town',
    circle: 'Private group',
  };
  const names = visibility.flatMap(key => labels[key]).filter(Boolean);
  if (names.length < 2) return names[0] || '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
