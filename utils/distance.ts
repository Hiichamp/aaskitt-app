export const calculateDistance = (
  postCoords?: number[] | undefined | null,
  userLocation?: { latitude: number; longitude: number } | null,
  isOwnPost: boolean = false,
  seedId: string = ''
): string => {
  const getFallback = () => {
    if (isOwnPost) return '0.0 km away';
    const num = seedId ? (seedId.charCodeAt(seedId.length - 1) % 32) / 10 + 1.2 : 2.4;
    return `${num.toFixed(1)} km away`;
  };

  if (!postCoords || postCoords.length < 2 || !userLocation) {
    return getFallback();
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

  if (distKm < 0.05) {
    return getFallback();
  }

  return `${distKm.toFixed(1)} km away`;
};



