// From joining a group during setup to the next Home visit only. Never persist
// neighborhood membership on the device or show it to another account.
let welcome;

export function setWelcomeNeighborhood(userId, neighborhood) {
  if (!userId || !neighborhood?.id || !neighborhood.name) return;
  welcome = { userId, id: neighborhood.id, name: neighborhood.name };
}

export function takeWelcomeNeighborhood(userId) {
  if (!userId || !welcome) return;
  const pending = welcome;
  welcome = undefined;
  if (pending.userId === userId) return { id: pending.id, name: pending.name };
}
