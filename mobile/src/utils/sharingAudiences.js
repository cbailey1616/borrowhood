// Town always requires a tap, even when it is the only reachable audience.
export function initialVisibility({ community, friends }) {
  if (community?.id) return ['neighborhood'];
  if (friends.count > 0) return ['close_friends'];
  return [];
}

export function audienceNames(visibility, communityName, townName) {
  const labels = {
    close_friends: 'Friends',
    neighborhood: communityName || 'Neighborhood',
    town: townName ? `Town (${townName})` : 'Town',
    circle: 'Private group',
  };
  const names = visibility.map(key => labels[key]).filter(Boolean);
  if (names.length < 2) return names[0] || '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
