import React, { useMemo } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { Colors } from "@bautistago/ui";
import { Icons } from "./Icons";
import { calculateDistanceKm, estimateDeliveryMinutes } from "@bautistago/geo";
import type { OrderStatus } from "@bautistago/api-client";

interface RouteMapProps {
  originLat?: number;
  originLng?: number;
  destLat?: number;
  destLng?: number;
  destAddress?: string;
  driverLat?: number;
  driverLng?: number;
  driverSpeed?: number;
  orderStatus: OrderStatus;
}

export function RouteMap({
  originLat = 20.91436,
  originLng = -100.74523,
  destLat = 20.92380,
  destLng = -100.75120,
  destAddress = "Calle Los Laureles #234",
  driverLat,
  driverLng,
  driverSpeed,
  orderStatus,
}: RouteMapProps) {
  // Posición actual del repartidor según telemetría o estado
  const isEnRuta = orderStatus === "OUT_FOR_DELIVERY";
  const isEntregado = orderStatus === "DELIVERED";

  const effectiveDriverLat = useMemo(() => {
    if (driverLat) return driverLat;
    if (isEntregado) return destLat;
    if (isEnRuta) return originLat + (destLat - originLat) * 0.65;
    return originLat;
  }, [driverLat, isEntregado, isEnRuta, originLat, destLat]);

  const effectiveDriverLng = useMemo(() => {
    if (driverLng) return driverLng;
    if (isEntregado) return destLng;
    if (isEnRuta) return originLng + (destLng - originLng) * 0.65;
    return originLng;
  }, [driverLng, isEntregado, isEnRuta, originLng, destLng]);

  // Distancia y tiempo restante usando @bautistago/geo
  const distanceKm = useMemo(() => {
    return calculateDistanceKm(
      { latitude: effectiveDriverLat, longitude: effectiveDriverLng },
      { latitude: destLat, longitude: destLng }
    );
  }, [effectiveDriverLat, effectiveDriverLng, destLat, destLng]);

  const etaMinutes = useMemo(() => {
    if (isEntregado) return 0;
    const prepRemaining = orderStatus === "PENDING_KITCHEN" ? 15 : orderStatus === "IN_PREPARATION" ? 10 : 0;
    return estimateDeliveryMinutes(distanceKm, prepRemaining);
  }, [distanceKm, orderStatus, isEntregado]);

  // HTML y Leaflet interactivo completo para renderizar el mapa geográfico real
  const mapHtml = useMemo(() => {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map {
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      background: #F8FAFC;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .custom-marker {
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      box-shadow: 0 4px 10px rgba(0,0,0,0.25);
    }
    .marker-origin {
      background: #B91C1C;
      color: #FFF;
      width: 38px;
      height: 38px;
      font-size: 20px;
      border: 3px solid #FFF;
    }
    .marker-driver {
      background: #2563EB;
      color: #FFF;
      width: 44px;
      height: 44px;
      font-size: 24px;
      border: 3px solid #FFF;
      position: relative;
    }
    .driver-pulse {
      position: absolute;
      width: 58px;
      height: 58px;
      border-radius: 50%;
      background: rgba(37, 99, 235, 0.35);
      animation: pulse 1.8s infinite;
      z-index: -1;
    }
    @keyframes pulse {
      0% { transform: scale(0.7); opacity: 1; }
      100% { transform: scale(1.4); opacity: 0; }
    }
    .marker-dest {
      background: #10B981;
      color: #FFF;
      width: 38px;
      height: 38px;
      font-size: 20px;
      border: 3px solid #FFF;
    }
    .label-callout {
      background: #1E293B;
      color: #FFF;
      font-size: 11px;
      font-weight: 800;
      padding: 4px 8px;
      border-radius: 8px;
      white-space: nowrap;
      box-shadow: 0 2px 6px rgba(0,0,0,0.2);
    }
    .leaflet-popup-content-wrapper {
      border-radius: 12px;
      font-size: 12px;
      font-weight: 700;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const origin = [${originLat}, ${originLng}];
    const dest = [${destLat}, ${destLng}];
    const driver = [${effectiveDriverLat}, ${effectiveDriverLng}];

    const map = L.map('map', {
      zoomControl: false,
      attributionControl: false
    }).setView([20.916, -100.748], 15);

    // Tiles tipo Voyager (CartoDB) o OpenStreetMap claros y de alta calidad
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19
    }).addTo(map);

    // Marcador Origen (Cazo Matriz)
    const originIcon = L.divIcon({
      className: '',
      html: '<div class="custom-marker marker-origin">🍲</div>',
      iconSize: [38, 38],
      iconAnchor: [19, 19]
    });
    L.marker(origin, { icon: originIcon })
      .bindPopup('<b>BautistaGo Cazo Matriz</b><br/>Origen del pedido')
      .addTo(map);

    // Marcador Destino (Cliente)
    const destIcon = L.divIcon({
      className: '',
      html: '<div class="custom-marker marker-dest">📍</div>',
      iconSize: [38, 38],
      iconAnchor: [19, 19]
    });
    L.marker(dest, { icon: destIcon })
      .bindPopup('<b>Tu Domicilio</b><br/>${destAddress}')
      .addTo(map);

    // Marcador Repartidor en Ruta
    const driverIcon = L.divIcon({
      className: '',
      html: '<div class="custom-marker marker-driver"><div class="driver-pulse"></div>🛵</div>',
      iconSize: [44, 44],
      iconAnchor: [22, 22]
    });
    const driverMarker = L.marker(driver, { icon: driverIcon, zIndexOffset: 1000 })
      .bindPopup('<b>Repartidor Oficial</b><br/>En ruta con caja térmica')
      .addTo(map);

    // Trazado de ruta (Polyline entre sucursal, repartidor y destino)
    const routeCoordinates = [
      origin,
      driver,
      dest
    ];

    // Ruta base
    L.polyline(routeCoordinates, {
      color: '#2563EB',
      weight: 5,
      opacity: 0.85,
      dashArray: '8, 8',
      lineJoin: 'round'
    }).addTo(map);

    // Ajustar zoom para mostrar toda la ruta
    map.fitBounds([origin, dest, driver], { padding: [50, 50] });

    // Escuchar actualizaciones dinámicas de telemetría sin recargar el mapa
    window.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'UPDATE_TELEMETRY') {
        const newCoords = [event.data.lat, event.data.lng];
        driverMarker.setLatLng(newCoords);
        map.panTo(newCoords, { animate: true });
      }
    });
  </script>
</body>
</html>
    `;
  }, [originLat, originLng, destLat, destLng, effectiveDriverLat, effectiveDriverLng, destAddress]);

  return (
    <View style={styles.cardContainer}>
      {/* Contenedor del Mapa Interactivo */}
      <View style={styles.mapFrame}>
        {Platform.OS === "web" ? (
          <iframe
            srcDoc={mapHtml}
            style={{
              width: "100%",
              height: "100%",
              border: "none",
              borderRadius: 18,
            } as any}
            title="Ruta de Reparto BautistaGo"
          />
        ) : (
          <View style={styles.fallbackBox}>
            <Text style={{ fontSize: 32 }}>🗺️</Text>
            <Text style={styles.fallbackText}>Mapa disponible en modo web</Text>
          </View>
        )}

        {/* Badge Flotante Superior: Telemetría GPS en Vivo */}
        <View style={styles.gpsBadge}>
          <View style={styles.gpsDot} />
          <Icons.Motorcycle size={14} color={Colors.primary} />
          <Text style={styles.gpsText}>
            {isEntregado
              ? "Pedido Entregado"
              : isEnRuta
              ? `${driverSpeed ? Math.round(driverSpeed) : 32} km/h · ${distanceKm.toFixed(1)} km restantes`
              : "Repartidor esperando salida de cazo"}
          </Text>
        </View>

        {/* Badge Flotante Inferior: Tiempo Estimado de Llegada */}
        <View style={styles.etaFloatingBadge}>
          <Text style={styles.etaClockEmoji}>⏱️</Text>
          <View>
            <Text style={styles.etaLabel}>TIEMPO ESTIMADO</Text>
            <Text style={styles.etaValue}>
              {isEntregado
                ? "Entregado"
                : etaMinutes <= 1
                ? "Llegando a tu puerta"
                : `${etaMinutes} minutos`}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    marginBottom: 16,
  },
  mapFrame: {
    height: 280,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: "#F1F5F9",
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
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
  gpsBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  gpsDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#10B981", // Verde GPS activo
  },
  gpsText: {
    fontSize: 11,
    fontWeight: "800",
    color: Colors.text,
  },
  etaFloatingBadge: {
    position: "absolute",
    bottom: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(30, 41, 59, 0.95)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  etaClockEmoji: {
    fontSize: 18,
  },
  etaLabel: {
    fontSize: 9,
    fontWeight: "900",
    color: Colors.gold,
    letterSpacing: 0.5,
  },
  etaValue: {
    fontSize: 13,
    fontWeight: "800",
    color: "#FFF",
  },
});
