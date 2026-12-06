import React, { useMemo } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { Colors } from "@bautistago/ui";
import { Icons } from "./Icons";
import { calculateDistanceKm, estimateDeliveryMinutes } from "@bautistago/geo";
import type { OrderStatus } from "@bautistago/api-client";

// Ubicación fija del cazo matriz solicitada por el usuario
export const BAUTISTAGO_ORIGIN = {
  address: "1o. de Mayo 68, Ignacio Ramirez, 37748 San Miguel de Allende, Gto.",
  lat: 20.91513,
  lng: -100.71881,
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

export function RouteMap({
  originLat = BAUTISTAGO_ORIGIN.lat,
  originLng = BAUTISTAGO_ORIGIN.lng,
  originAddress = BAUTISTAGO_ORIGIN.address,
  destLat = 20.91450,
  destLng = -100.74520,
  destAddress = "Calle Los Laureles #234",
  driverLat,
  driverLng,
  driverSpeed,
  orderStatus,
}: RouteMapProps) {
  const isEnRuta = orderStatus === "OUT_FOR_DELIVERY";
  const isEntregado = orderStatus === "DELIVERED";

  // Distancia y tiempo estimado usando @bautistago/geo
  const distanceKm = useMemo(() => {
    return calculateDistanceKm(
      { latitude: originLat, longitude: originLng },
      { latitude: destLat, longitude: destLng }
    );
  }, [originLat, originLng, destLat, destLng]);

  const etaMinutes = useMemo(() => {
    if (isEntregado) return 0;
    const prepRemaining =
      orderStatus === "PENDING_KITCHEN" ? 15 : orderStatus === "IN_PREPARATION" ? 10 : 0;
    return estimateDeliveryMinutes(distanceKm, prepRemaining);
  }, [distanceKm, orderStatus, isEntregado]);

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
        <div class="dest-floating-title">${originAddress.split(",")[0]} ➔ ${destAddress.split(",")[0]}</div>
        <div class="dest-floating-sub">${
          isEnRuta
            ? `${distanceKm.toFixed(1)} km · Repartidor en camino`
            : isEntregado
            ? "Pedido entregado en tu domicilio"
            : `${distanceKm.toFixed(1)} km · En cocina (esperando repartidor)`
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
    // Destino: Calle Los Laureles #234 (San Miguel de Allende)
    const destCoords = [${destLat}, ${destLng}];

    // Ruta fija trazada por las calles reales de San Miguel de Allende
    const ROUTE_WAYPOINTS = [
      [20.91513, -100.71881],
      [20.91492, -100.71885],
      [20.91440, -100.71901],
      [20.91282, -100.71932],
      [20.91146, -100.71960],
      [20.90978, -100.71995],
      [20.90884, -100.72013],
      [20.90813, -100.72028],
      [20.90777, -100.72051],
      [20.90681, -100.72073],
      [20.90521, -100.72104],
      [20.90531, -100.72252],
      [20.90548, -100.72359],
      [20.90564, -100.72470],
      [20.90575, -100.72573],
      [20.90583, -100.72658],
      [20.90590, -100.72731],
      [20.90599, -100.72815],
      [20.90601, -100.72881],
      [20.90600, -100.72949],
      [20.90602, -100.73091],
      [20.90593, -100.73196],
      [20.90578, -100.73269],
      [20.90569, -100.73317],
      [20.90560, -100.73372],
      [20.90611, -100.73533],
      [20.90654, -100.73642],
      [20.90684, -100.73697],
      [20.90724, -100.73750],
      [20.90813, -100.73827],
      [20.90867, -100.73858],
      [20.90955, -100.73882],
      [20.91046, -100.73882],
      [20.91137, -100.73882],
      [20.91174, -100.73893],
      [20.91233, -100.73914],
      [20.91273, -100.73982],
      [20.91275, -100.74047],
      [20.91270, -100.74201],
      [20.91269, -100.74363],
      [20.91264, -100.74513],
      [20.91398, -100.74521],
      [20.91445, -100.74524],
      destCoords
    ];

    // Inicializar Leaflet centrado en San Miguel de Allende
    const map = L.map('map', {
      zoomControl: false,
      attributionControl: false
    }).setView([20.911, -100.733], 14.5);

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

    // ─── MARCADOR DESTINO (Calle Los Laureles #234) ───
    const destHtml = \`
      <div class="dest-pin-container">
        <div class="dest-callout-pill">${destAddress.split(",")[0]}</div>
        <div class="dest-teardrop">
          <div class="dest-inner-dot"></div>
        </div>
      </div>
    \`;
    const destIcon = L.divIcon({
      className: '',
      html: destHtml,
      iconSize: [160, 52],
      iconAnchor: [80, 50]
    });
    L.marker(destCoords, { icon: destIcon }).addTo(map);

    // ─── MARCADOR ORIGEN (Local Base / 1o. de Mayo 68) ───
    const originHtml = \`
      <div class="origin-pin-container">
        <div class="origin-callout-pill">Local Base</div>
        <div class="origin-gps-dot"></div>
      </div>
    \`;
    const originIcon = L.divIcon({
      className: '',
      html: originHtml,
      iconSize: [120, 30],
      iconAnchor: [100, 15]
    });
    L.marker(originCoords, { icon: originIcon }).addTo(map);

    // ─── LÍNEA DE RUTA DEL LOCAL AL CLIENTE ───
    const isEnRuta = ${isEnRuta ? "true" : "false"};
    const isEntregado = ${isEntregado ? "true" : "false"};
    const activeDriverIndex = isEntregado
      ? ROUTE_WAYPOINTS.length - 1
      : isEnRuta
      ? Math.floor(ROUTE_WAYPOINTS.length * 0.52)
      : 0;

    if (isEnRuta || isEntregado) {
      const firstHalf = ROUTE_WAYPOINTS.slice(0, activeDriverIndex + 1);
      const secondHalf = ROUTE_WAYPOINTS.slice(activeDriverIndex);

      // Tramo verde (ya recorrido)
      L.polyline(firstHalf, {
        color: '#00A86B',
        weight: 6,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(map);

      // Tramo azul (restante hacia el cliente)
      L.polyline(secondHalf, {
        color: '#0066CC',
        weight: 6,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(map);

      // Marcador repartidor solo cuando la orden ya fue tomada (OUT_FOR_DELIVERY)
      const driverPoint = ${
        driverLat && driverLng
          ? `[${driverLat}, ${driverLng}]`
          : "ROUTE_WAYPOINTS[activeDriverIndex]"
      };
      const driverHtml = \`
        <div class="driver-scooter-marker">🛵</div>
      \`;
      const driverIcon = L.divIcon({
        className: '',
        html: driverHtml,
        iconSize: [44, 44],
        iconAnchor: [22, 22]
      });
      L.marker(driverPoint, { icon: driverIcon, zIndexOffset: 2000 }).addTo(map);
    } else {
      // Mientras está en cocina / esperando repartidor, solo mostramos la ruta estimada en azul
      L.polyline(ROUTE_WAYPOINTS, {
        color: '#0066CC',
        weight: 5,
        opacity: 0.75,
        dashArray: '8, 8',
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(map);
    }

    // Ajustar límites de vista para encuadrar toda la ruta
    map.fitBounds([originCoords, destCoords], { padding: [60, 60] });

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
    originAddress,
    destLat,
    destLng,
    destAddress,
    distanceKm,
    etaMinutes,
    isEnRuta,
    isEntregado,
    driverLat,
    driverLng,
  ]);

  return (
    <View style={styles.cardContainer}>
      <View style={styles.mapFrame}>
        {Platform.OS === "web" ? (
          <iframe
            srcDoc={mapHtml}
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
