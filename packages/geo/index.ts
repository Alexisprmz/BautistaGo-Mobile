export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * Calcula la distancia en kilómetros entre dos coordenadas usando la fórmula de Haversine.
 */
export function calculateDistanceKm(coord1: Coordinates, coord2: Coordinates): number {
  const R = 6371; // Radio de la Tierra en km
  const dLat = toRad(coord2.latitude - coord1.latitude);
  const dLon = toRad(coord2.longitude - coord1.longitude);
  const lat1 = toRad(coord1.latitude);
  const lat2 = toRad(coord2.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Estima tiempo de entrega en minutos para reparto en moto (asumiendo 30 km/h promedio en ciudad).
 */
export function estimateDeliveryMinutes(distanceKm: number, prepRemainingMin = 10): number {
  const travelMin = Math.round((distanceKm / 30) * 60);
  return Math.max(5, prepRemainingMin + travelMin);
}

const DEFAULT_SMA_CENTER: Coordinates = {
  latitude: 20.9145,
  longitude: -100.7452,
};

/**
 * Geocodifica una dirección de entrega usando OpenStreetMap Nominatim
 * enfocada en San Miguel de Allende, Guanajuato.
 */
export async function geocodeAddress(address: string): Promise<Coordinates> {
  const cleaned = address.trim();
  if (!cleaned) return DEFAULT_SMA_CENTER;

  const lower = cleaned.toLowerCase();
  const hasCity =
    lower.includes("san miguel") || lower.includes("guanajuato") || lower.includes("gto");
  const queries = hasCity
    ? [cleaned]
    : [`${cleaned}, San Miguel de Allende, Guanajuato`, cleaned];

  for (const q of queries) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&viewbox=-100.88,21.02,-100.60,20.80&q=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      clearTimeout(timeout);

      if (!res.ok) continue;
      const data = (await res.json()) as Array<{ lat?: string; lon?: string }>;
      if (Array.isArray(data) && data.length > 0) {
        const lat = Number(data[0].lat);
        const lng = Number(data[0].lon);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          return { latitude: lat, longitude: lng };
        }
      }
    } catch {
      // Intentar siguiente consulta o devolver centro por defecto
    }
  }

  return DEFAULT_SMA_CENTER;
}

/**
 * Convierte coordenadas GPS en una dirección legible usando OpenStreetMap Nominatim.
 */
export async function reverseGeocode(latitude: number, longitude: number): Promise<string | null> {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
      String(latitude)
    )}&lon=${encodeURIComponent(String(longitude))}&addressdetails=1`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        road?: string;
        house_number?: string;
        neighbourhood?: string;
        suburb?: string;
        city?: string;
        town?: string;
        village?: string;
        postcode?: string;
        state?: string;
      };
    };

    const addr = data?.address;
    if (addr) {
      const street = [addr.road, addr.house_number].filter(Boolean).join(" ");
      const colony = addr.neighbourhood || addr.suburb;
      const city = addr.city || addr.town || addr.village;
      const parts = [street, colony, addr.postcode, city, addr.state].filter(Boolean);
      if (parts.length >= 2) {
        return parts.join(", ");
      }
    }

    return data?.display_name ?? null;
  } catch {
    return null;
  }
}
