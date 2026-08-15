export const calculateDistance = (
  postCoords?: number[] | undefined | null,
  userLocation?: { latitude: number; longitude: number } | null,
  isOwnPost: boolean = false,
  seedId: string = ''
): string => {
  const getFallback = () => {
    if (isOwnPost) return '0.0 km away';
    const num = seedId ? (seedId.charCodeAt(seedId.length - 1) % 15) / 10 + 0.8 : 1.2;
    return `${num.toFixed(1)} km away`;
  };

  if (!postCoords || postCoords.length < 2 || !userLocation) {
    return getFallback();
  }

  // Check if either coordinate set is the default fallback (Hyderabad: 17.3850, 78.4867)
  const isDefaultUserLoc = Math.abs(userLocation.latitude - 17.3850) < 0.005 && Math.abs(userLocation.longitude - 78.4867) < 0.005;
  const isDefaultPostCoords = Math.abs(postCoords[1] - 17.3850) < 0.005 && Math.abs(postCoords[0] - 78.4867) < 0.005;

  // If one side has real GPS and the other side is using default fallback coordinates, distance calculation is invalid!
  if (isDefaultUserLoc || isDefaultPostCoords) {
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

  if (isOwnPost || distKm < 0.2) {
    return '0.0 km away';
  }

  return `${distKm.toFixed(1)} km away`;
};



