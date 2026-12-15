import * as Location from 'expo-location';
import { normalizeUSState } from './usStates';

// Some devices return several placemarks, starting with a partial address.
// A subregion can be a county and a district can be just one neighborhood.
function townFromAddresses(addresses) {
  for (const address of addresses || []) {
    const country = address?.isoCountryCode?.toUpperCase();
    const city = address?.city?.trim();
    const state = normalizeUSState(address?.region);
    const territory = ['AS', 'GU', 'MP', 'PR', 'VI'].includes(country) && country === state;
    if (city && state && (!country || country === 'US' || territory)) return { city, state };
  }
  return { issue: 'noTown' };
}

// Native lookups can outlive the screen. A late fix must never overwrite
// manual input or trigger a second geocode after a retry.
async function within(promise, ms) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function findTown(isCurrent, fromSettings = false) {
  if (!await Location.hasServicesEnabledAsync()) return { issue: 'servicesOff' };
  if (!isCurrent()) return;
  const permission = fromSettings
    ? await Location.getForegroundPermissionsAsync()
    : await Location.requestForegroundPermissionsAsync();
  if (!isCurrent()) return;
  if (permission.status !== 'granted') {
    return { issue: permission.canAskAgain === false ? 'blocked' : 'denied' };
  }

  let position;
  try {
    position = await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 7000);
  } catch {
    if (!isCurrent()) return;
    // Only accept a recent, local fix. The member reviews it before saving.
    position = await within(Location.getLastKnownPositionAsync({ maxAge: 60000, requiredAccuracy: 1000 }), 1000);
  }
  if (!isCurrent()) return;
  if (!position?.coords) return { issue: 'unavailable' };
  const { latitude, longitude } = position.coords;
  const addresses = await within(Location.reverseGeocodeAsync({ latitude, longitude }), 5000);
  return townFromAddresses(addresses);
}
