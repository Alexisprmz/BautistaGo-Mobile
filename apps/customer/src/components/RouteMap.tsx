import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { Colors } from "@bautistago/ui";
import { calculateDistanceKm, estimateDeliveryMinutes } from "@bautistago/geo";
import type { OrderStatus } from "@bautistago/api-client";

// Ubicación fija del cazo matriz (mismo punto que usa la app de repartidor para 1o. de Mayo 68)
export const BAUTISTAGO_ORIGIN = {
  address: "1o. de Mayo 68, Ignacio Ramirez, 37748 San Miguel de Allende, Gto.",
  lat: 20.9072,
  lng: -100.7235,
};

interface RouteMapProps {
  originLat?: number;
  originLng?: number;
  originAddress?: string;
  destLat?: number;
  destLng?: number;
  destAddress?: string;
  driverLat?: number;
  driverLng?: number;
  driverSpeed?: number;
  orderStatus: OrderStatus;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function RouteMap({
  originLat = BAUTISTAGO_ORIGIN.lat,
  originLng = BAUTISTAGO_ORIGIN.lng,
  originAddress = BAUTISTAGO_ORIGIN.address,
  destLat = 20.91450,
  destLng = -100.74520,
  destAddress = "Dirección de entrega",
  driverLat,
  driverLng,
  driverSpeed,
  orderStatus,
}: RouteMapProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const safeDestLat = Number.isFinite(Number(destLat)) ? Number(destLat) : 20.91450;
  const safeDestLng = Number.isFinite(Number(destLng)) ? Number(destLng) : -100.74520;
  const isEnRuta = orderStatus === "OUT_FOR_DELIVERY";
  const isEntregado = orderStatus === "DELIVERED";

  const activeFromLat =
    isEnRuta && driverLat != null && Number.isFinite(Number(driverLat))
      ? Number(driverLat)
      : originLat;
  const activeFromLng =
    isEnRuta && driverLng != null && Number.isFinite(Number(driverLng))
      ? Number(driverLng)
      : originLng;

  // Distancia y tiempo estimado usando @bautistago/geo (desde posición actual del repartidor)
  const distanceKm = useMemo(() => {
    return calculateDistanceKm(
      { latitude: activeFromLat, longitude: activeFromLng },
      { latitude: safeDestLat, longitude: safeDestLng }
    );
  }, [activeFromLat, activeFromLng, safeDestLat, safeDestLng]);

  const etaMinutes = useMemo(() => {
    if (isEntregado) return 0;
    const prepRemaining =
      orderStatus === "PENDING_KITCHEN" ? 15 : orderStatus === "IN_PREPARATION" ? 10 : 0;
    return estimateDeliveryMinutes(distanceKm, prepRemaining);
  }, [distanceKm, orderStatus, isEntregado]);

  // Enviar actualización de telemetría GPS al iframe sin recargar el mapa
  const sendTelemetryToIframe = useCallback(() => {
    if (Platform.OS !== "web" || !iframeRef.current?.contentWindow) return;
    if (driverLat == null || driverLng == null) return;
    const lat = Number(driverLat);
    const lng = Number(driverLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    iframeRef.current.contentWindow.postMessage(
      {
        type: "UPDATE_TELEMETRY",
        lat,
        lng,
        speed: driverSpeed,
        distanceKm,
        etaMinutes,
      },
      "*"
    );
  }, [driverLat, driverLng, driverSpeed, distanceKm, etaMinutes]);

  useEffect(() => {
    sendTelemetryToIframe();
  }, [sendTelemetryToIframe]);

  // Posición del repartidor si está en camino
  const driverPosition = useMemo(() => {
    if (driverLat && driverLng) return [driverLat, driverLng];
    if (isEntregado) return [destLat, destLng];
    // Punto intermedio en la ruta
    return [20.90684, -100.73697];
  }, [driverLat, driverLng, isEntregado, destLat, destLng]);

  const mapHtml = useMemo(() => {
    return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>BautistaGo - Ruta de Entrega</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    * {
      box-sizing: border-box;
      -webkit-font-smoothing: antialiased;
      margin: 0;
      padding: 0;
    }
    html, body, #map-container {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #F4F3ED;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
    }
    #map {
      width: 100%;
      height: 100%;
      position: absolute;
      top: 0;
      left: 0;
      z-index: 1;
    }

    /* ─── BOTONES FLOTANTES DERECHOS ─── */
    .floating-fab-group {
      position: absolute;
      top: 14px;
      right: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      z-index: 1000;
    }
    .fab-btn {
      width: 44px;
      height: 44px;
      border-radius: 14px;
      background: #FFFFFF;
      box-shadow: 0 4px 14px rgba(0,0,0,0.16);
      display: flex;
      align-items: center;
      justify-content: center;
      border: none;
      cursor: pointer;
      font-size: 20px;
      transition: all 0.15s ease;
    }
    .fab-btn:hover {
      transform: scale(1.06);
      box-shadow: 0 6px 18px rgba(0,0,0,0.22);
    }
    .fab-btn:active {
      transform: scale(0.92);
    }

    /* ─── MARCADORES DEL MAPA (Exactos a la imagen) ─── */
    /* Destino: Callout rojo + Pin rojo */
    .dest-pin-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      cursor: pointer;
    }
    .dest-callout-pill {
      background: #A50E0E;
      color: #FFFFFF;
      font-size: 11.5px;
      font-weight: 800;
      padding: 4px 10px;
      border-radius: 14px;
      white-space: nowrap;
      box-shadow: 0 3px 8px rgba(0,0,0,0.3);
      margin-bottom: 3px;
    }
    .dest-teardrop {
      width: 26px;
      height: 26px;
      border-radius: 50% 50% 50% 0;
      background: #B91C1C;
      transform: rotate(-45deg);
      border: 2px solid #FFFFFF;
      box-shadow: 0 4px 10px rgba(0,0,0,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .dest-inner-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #FFFFFF;
      transform: rotate(45deg);
    }

    /* Origen: Callout negro "Local Base" + Dot azul GPS */
    .origin-pin-container {
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
    }
    .origin-callout-pill {
      background: #111827;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 800;
      padding: 3px 9px;
      border-radius: 12px;
      white-space: nowrap;
      box-shadow: 0 3px 8px rgba(0,0,0,0.3);
    }
    .origin-gps-dot {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: #007AFF;
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.4), 0 3px 8px rgba(0,0,0,0.25);
    }

    /* Repartidor: Círculo con borde dorado y fondo azul + Moto amarilla */
    .driver-scooter-marker {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: #0284C7;
      border: 3.5px solid #F59E0B;
      box-shadow: 0 4px 14px rgba(0,0,0,0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      position: relative;
      cursor: pointer;
      transition: transform 0.2s linear;
    }
    .driver-scooter-marker:hover {
      transform: scale(1.1);
    }

    /* Badge flotante inferior con dirección de destino */
    .dest-floating-info {
      position: absolute;
      bottom: 16px;
      left: 14px;
      background: rgba(255, 255, 255, 0.95);
      backdrop-filter: blur(12px);
      padding: 8px 14px;
      border-radius: 16px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.12);
      border: 1px solid rgba(0,0,0,0.06);
      z-index: 1000;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .dest-floating-title {
      font-size: 11px;
      font-weight: 800;
      color: #1F2937;
    }
    .dest-floating-sub {
      font-size: 10px;
      color: #6B7280;
      font-weight: 600;
    }

    /* Manija inferior de bottom sheet */
    .bottom-drag-handle {
      position: absolute;
      bottom: 8px;
      left: 50%;
      transform: translateX(-50%);
      width: 44px;
      height: 4px;
      background: #D1D5DB;
      border-radius: 2px;
      z-index: 1000;
    }
  </style>
</head>
<body>
  <div id="map-container">
    <!-- Botones Flotantes Derechos -->
    <div class="floating-fab-group">
      <button class="fab-btn" id="btnSatellite" title="Cambiar Vista Satélite">📡</button>
      <button class="fab-btn" id="btnAlert" title="Alertas de Tráfico">⚠️</button>
      <button class="fab-btn" id="btnRecenter" title="Centrar Ruta">↗</button>
    </div>

    <!-- Contenedor del Mapa -->
    <div id="map"></div>

    <!-- Badge Info Trayecto -->
    <div class="dest-floating-info">
      <span style="font-size: 18px;">${isEnRuta ? "🛵" : isEntregado ? "🎉" : "🍲"}</span>
      <div>
        <div class="dest-floating-title">${isEntregado ? "Pedido entregado" : "Reparto en camino"}</div>
        <div class="dest-floating-sub" id="routeSubText">${
          isEnRuta
            ? `${distanceKm.toFixed(1)} km · Aprox. ${etaMinutes} min`
            : isEntregado
            ? "Entregado en tu domicilio"
            : `${distanceKm.toFixed(1)} km · En cocina`
        }</div>
      </div>
    </div>

    <!-- Handle inferior -->
    <div class="bottom-drag-handle"></div>
  </div>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    // Origen: 1o. de Mayo 68, Ignacio Ramirez, San Miguel de Allende (Local Base)
    const originCoords = [${originLat}, ${originLng}];
    // Destino: Dirección del cliente
    const destCoords = [${safeDestLat}, ${safeDestLng}];

    // Inicializar Leaflet centrado entre origen y destino
    const map = L.map('map', {
      zoomControl: false,
      attributionControl: false
    }).setView([(originCoords[0] + destCoords[0]) / 2, (originCoords[1] + destCoords[1]) / 2], 14.5);

    // Capa de calles (Google Maps - sin marcas de agua)
    const streetLayer = L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['0', '1', '2', '3']
    }).addTo(map);

    // Capa de satélite híbrido
    const satLayer = L.tileLayer('https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['0', '1', '2', '3']
    });
    let isSat = false;

    // ─── MARCADOR DESTINO (Pin rojo sin etiqueta de calle) ───
    const destHtml = \`
      <div class="dest-pin-container">
        <div class="dest-teardrop">
          <div class="dest-inner-dot"></div>
        </div>
      </div>
    \`;
    const destIcon = L.divIcon({
      className: '',
      html: destHtml,
      iconSize: [28, 34],
      iconAnchor: [14, 32]
    });
    L.marker(destCoords, { icon: destIcon }).addTo(map);

    // ─── MARCADOR ORIGEN (Punto GPS azul sin texto Local Base) ───
    const originHtml = \`
      <div class="origin-pin-container">
        <div class="origin-gps-dot"></div>
      </div>
    \`;
    const originIcon = L.divIcon({
      className: '',
      html: originHtml,
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });
    L.marker(originCoords, { icon: originIcon }).addTo(map);

    // ─── LÍNEA DE RUTA DINÁMICA DEL LOCAL AL CLIENTE ───
    const isEnRuta = ${isEnRuta ? "true" : "false"};
    const isEntregado = ${isEntregado ? "true" : "false"};
    const routeLayerGroup = L.layerGroup().addTo(map);
    let streetPointsCache = [originCoords, destCoords];
    let currentDriverPos = ${
      isEntregado
        ? "destCoords"
        : driverLat != null && driverLng != null && Number.isFinite(Number(driverLat)) && Number.isFinite(Number(driverLng))
        ? `[${Number(driverLat)}, ${Number(driverLng)}]`
        : "originCoords"
    };
    let driverMarker = null;

    function findClosestIndex(points, pos) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < points.length; i++) {
        const dLat = points[i][0] - pos[0];
        const dLng = points[i][1] - pos[1];
        const d = dLat * dLat + dLng * dLng;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    }

    function renderRoutePoints(points) {
      routeLayerGroup.clearLayers();
      streetPointsCache = points;

      if (isEnRuta || isEntregado) {
        const splitIdx = isEntregado ? points.length - 1 : findClosestIndex(points, currentDriverPos);
        const firstHalf = points.slice(0, splitIdx + 1);
        const secondHalf = points.slice(splitIdx);

        if (firstHalf.length >= 2) {
          L.polyline(firstHalf, {
            color: '#00A86B',
            weight: 6,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round'
          }).addTo(routeLayerGroup);
        }

        if (secondHalf.length >= 2) {
          L.polyline(secondHalf, {
            color: '#0066CC',
            weight: 6,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round'
          }).addTo(routeLayerGroup);
        }

        const driverHtml = \`<div class="driver-scooter-marker">🛵</div>\`;
        const driverIcon = L.divIcon({
          className: '',
          html: driverHtml,
          iconSize: [44, 44],
          iconAnchor: [22, 22]
        });
        driverMarker = L.marker(currentDriverPos, { icon: driverIcon, zIndexOffset: 2000 }).addTo(routeLayerGroup);
      } else {
        L.polyline(points, {
          color: '#0066CC',
          weight: 5,
          opacity: 0.8,
          dashArray: '8, 8',
          lineCap: 'round',
          lineJoin: 'round'
        }).addTo(routeLayerGroup);
      }
    }

    // Trazo inicial directo mientras carga la ruta real por calles
    renderRoutePoints([originCoords, destCoords]);
    map.fitBounds([originCoords, destCoords], { padding: [60, 60] });

    // Escuchar actualizaciones de GPS en vivo desde Socket.IO vía postMessage
    window.addEventListener('message', function(event) {
      if (event.data && event.data.type === 'UPDATE_TELEMETRY') {
        const lat = Number(event.data.lat);
        const lng = Number(event.data.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          currentDriverPos = [lat, lng];
          if (driverMarker) {
            driverMarker.setLatLng(currentDriverPos);
          }
          map.panTo(currentDriverPos, { animate: true });
          renderRoutePoints(streetPointsCache);
          const subEl = document.getElementById('routeSubText');
          if (subEl && typeof event.data.distanceKm === 'number' && typeof event.data.etaMinutes === 'number') {
            subEl.textContent = event.data.distanceKm.toFixed(1) + ' km · Aprox. ' + event.data.etaMinutes + ' min';
          }
        }
      }
    });

    // Obtener ruta real por calles desde OSRM hacia la dirección del cliente
    fetch('https://router.project-osrm.org/route/v1/driving/' + originCoords[1] + ',' + originCoords[0] + ';' + destCoords[1] + ',' + destCoords[0] + '?overview=full&geometries=geojson')
      .then(function(r) { return r.json(); })
      .then(function(data) {
        if (data && data.routes && data.routes[0] && data.routes[0].geometry && Array.isArray(data.routes[0].geometry.coordinates)) {
          const streetPoints = data.routes[0].geometry.coordinates.map(function(c) { return [c[1], c[0]]; });
          if (streetPoints.length >= 2) {
            renderRoutePoints(streetPoints);
            map.fitBounds(L.latLngBounds(streetPoints), { padding: [60, 60] });
          }
        }
      })
      .catch(function() {
        // Mantener línea directa de respaldo si OSRM no responde
      });

    // Acciones de botones flotantes
    const btnSatellite = document.getElementById('btnSatellite');
    const btnAlert = document.getElementById('btnAlert');
    const btnRecenter = document.getElementById('btnRecenter');

    btnSatellite.addEventListener('click', () => {
      if (isSat) {
        map.removeLayer(satLayer);
        map.addLayer(streetLayer);
        isSat = false;
      } else {
        map.removeLayer(streetLayer);
        map.addLayer(satLayer);
        isSat = true;
      }
    });

    btnAlert.addEventListener('click', () => {
      alert("⚠️ Alerta de Ruta: Tráfico fluido y despejado desde Ignacio Ramírez hacia Centro.");
    });

    btnRecenter.addEventListener('click', () => {
      map.fitBounds([originCoords, destCoords], { padding: [60, 60] });
    });
  </script>
</body>
</html>
    `;
  }, [
    originLat,
    originLng,
    safeDestLat,
    safeDestLng,
    isEnRuta,
    isEntregado,
  ]);

  return (
    <View style={styles.cardContainer}>
      <View style={styles.mapFrame}>
        {Platform.OS === "web" ? (
          <iframe
            ref={iframeRef}
            srcDoc={mapHtml}
            onLoad={sendTelemetryToIframe}
            style={
              {
                width: "100%",
                height: "100%",
                border: "none",
                borderRadius: 24,
              } as any
            }
            title="BautistaGo Ruta de Entrega"
          />
        ) : (
          <View style={styles.fallbackBox}>
            <Text style={{ fontSize: 36 }}>🛵</Text>
            <Text style={styles.fallbackText}>Mapa disponible en navegador</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    marginBottom: 16,
  },
  mapFrame: {
    height: 420,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    backgroundColor: "#F4F3ED",
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 6,
  },
  fallbackBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackText: {
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 6,
  },
});
