export const calculateDistance = (postCoords: number[], userLocation: { latitude: number, longitude: number } | null) => {
  if (!postCoords || postCoords.length < 2 || !userLocation) return 'Nearby';

  const R = 6371e3; // Earth radius in meters
  const toRad = (deg: number) => deg * Math.PI / 180;

  const lat1 = toRad(userLocation.latitude);
  const lat2 = toRad(postCoords[1]);
  const dLat = toRad(postCoords[1] - userLocation.latitude);
  const dLng = toRad(postCoords[0] - userLocation.longitude);

  const a = Math.sin(dLat/2)**2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng/2)**2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const dist = Math.floor(R * c);

  if (dist > 1000) return `${(dist/1000).toFixed(1)} km away`;
  return `${dist}m away`;
};
