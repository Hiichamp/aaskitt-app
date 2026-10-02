export const calculateDistance = (
  postCoords?: number[] | undefined | null,
  userLocation?: { latitude: number; longitude: number } | null,
  isOwnPost: boolean = false,
  seedId: string = ''
): string => {
  if (isOwnPost) return '0.0 km (You)';

  if (!postCoords || postCoords.length < 2 || !userLocation) {
    return 'Nearby';
  }

  const R = 6371; // Earth radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const lat1 = toRad(userLocation.latitude);
  const lat2 = toRad(postCoords[1]);
  const dLat = toRad(postCoords[1] - userLocation.latitude);
  const dLng = toRad(postCoords[0] - userLocation.longitude);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distKm = R * c;

  if (distKm < 0.2) {
    return 'Nearby (<200m)';
  }

  if (distKm > 50) {
    return `${Math.round(distKm)} km away`;
  }

  return `${distKm.toFixed(1)} km away`;
};

export const getNumericDistanceKm = (
  coords?: number[] | { latitude: number; longitude: number } | null,
  userLocation?: { latitude: number; longitude: number } | null
): number | null => {
  if (!coords || !userLocation) return null;
  let lat: number;
  let lng: number;

  if (Array.isArray(coords)) {
    if (coords.length < 2) return null;
    lng = coords[0];
    lat = coords[1];
  } else if (typeof coords === 'object' && 'latitude' in coords && 'longitude' in coords) {
    lat = coords.latitude;
    lng = coords.longitude;
  } else {
    return null;
  }

  if (isNaN(lat) || isNaN(lng) || isNaN(userLocation.latitude) || isNaN(userLocation.longitude)) {
    return null;
  }

  const R = 6371; // Earth radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const lat1 = toRad(userLocation.latitude);
  const lat2 = toRad(lat);
  const dLat = toRad(lat - userLocation.latitude);
  const dLng = toRad(lng - userLocation.longitude);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};
