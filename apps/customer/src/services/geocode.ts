/**
 * Geocodifica una dirección de entrega usando OpenStreetMap Nominatim.
 * Si no encuentra coincidencia o falla la red, devuelve null para usar respaldo.
 */
export async function geocodeAddress(
  rawAddress: string
): Promise<{ latitude: number; longitude: number } | null> {
  const cleaned = rawAddress.trim();
  if (!cleaned) return null;

  const hasCity =
    cleaned.toLowerCase().includes("san miguel") ||
    cleaned.toLowerCase().includes("guanajuato") ||
    cleaned.toLowerCase().includes("gto");

  const queries = hasCity
    ? [cleaned]
    : [`${cleaned}, San Miguel de Allende, Guanajuato, México`, cleaned];

  for (const q of queries) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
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
      // Continuar con el siguiente intento o devolver null
    }
  }

  return null;
}
