import React, { useEffect, useMemo, useRef } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { Colors } from "@bautistago/ui";

interface AddressPickerMapProps {
  latitude: number;
  longitude: number;
  onLocationChange: (coords: { latitude: number; longitude: number }) => void;
}

/**
 * Mini-mapa interactivo con pin arrastrable para ubicar la puerta exacta de entrega.
 */
export function AddressPickerMap({
  latitude,
  longitude,
  onLocationChange,
}: AddressPickerMapProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const onLocationChangeRef = useRef(onLocationChange);
  onLocationChangeRef.current = onLocationChange;

  const initialCoordsRef = useRef({ latitude, longitude });

  // Escuchar movimientos del pin desde el iframe
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const handleMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === "PIN_MOVED") {
        const lat = Number(event.data.lat);
        const lng = Number(event.data.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          onLocationChangeRef.current({ latitude: lat, longitude: lng });
        }
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Mover el pin programáticamente cuando cambia la ubicación desde GPS o texto
  useEffect(() => {
    if (Platform.OS !== "web" || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      {
        type: "SET_PIN",
        lat: latitude,
        lng: longitude,
      },
      "*"
    );
  }, [latitude, longitude]);

  const mapHtml = useMemo(() => {
    const initLat = initialCoordsRef.current.latitude;
    const initLng = initialCoordsRef.current.longitude;
    return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #map { width: 100%; height: 100%; overflow: hidden; background: #F4F3ED; }
    .pin-hint {
      position: absolute;
      bottom: 8px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 23, 42, 0.85);
      color: #FFF;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 10.5px;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 12px;
      white-space: nowrap;
      pointer-events: none;
      z-index: 1000;
    }
    .custom-pin {
      width: 28px;
      height: 28px;
      border-radius: 50% 50% 50% 0;
      background: #DC2626;
      transform: rotate(-45deg);
      border: 2.5px solid #FFFFFF;
      box-shadow: 0 4px 12px rgba(0,0,0,0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: grab;
    }
    .custom-pin-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #FFFFFF;
      transform: rotate(45deg);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="pin-hint">Arrastra el pin rojo o toca tu puerta exacta</div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const map = L.map('map', {
      zoomControl: true,
      attributionControl: false
    }).setView([${initLat}, ${initLng}], 16);

    L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['0', '1', '2', '3']
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: '',
      html: '<div class="custom-pin"><div class="custom-pin-dot"></div></div>',
      iconSize: [28, 34],
      iconAnchor: [14, 32]
    });

    const marker = L.marker([${initLat}, ${initLng}], {
      draggable: true,
      icon: pinIcon
    }).addTo(map);

    function emitPosition(latlng) {
      window.parent.postMessage({
        type: 'PIN_MOVED',
        lat: latlng.lat,
        lng: latlng.lng
      }, '*');
    }

    marker.on('dragend', function() {
      emitPosition(marker.getLatLng());
    });

    map.on('click', function(e) {
      marker.setLatLng(e.latlng);
      emitPosition(e.latlng);
    });

    window.addEventListener('message', function(event) {
      if (event.data && event.data.type === 'SET_PIN') {
        const lat = Number(event.data.lat);
        const lng = Number(event.data.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          const next = L.latLng(lat, lng);
          marker.setLatLng(next);
          map.panTo(next, { animate: true });
        }
      }
    });
  </script>
</body>
</html>
    `;
  }, []);

  return (
    <View style={styles.container}>
      {Platform.OS === "web" ? (
        <iframe
          ref={iframeRef}
          srcDoc={mapHtml}
          style={
            {
              width: "100%",
              height: "100%",
              border: "none",
              borderRadius: 14,
            } as any
          }
          title="Selector de ubicación exacta"
        />
      ) : (
        <View style={styles.fallback}>
          <Text style={styles.fallbackText}>
            📍 Pin en {latitude.toFixed(5)}, {longitude.toFixed(5)}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 10,
    height: 205,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: "#F4F3ED",
  },
  fallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: "600",
  },
});
