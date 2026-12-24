import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster";
import { formatINR, formatPriceUnit, type PublicListingCard } from "../../api/platform";

type ServicesMapViewProps = {
  items: PublicListingCard[];
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  onSearchArea: (lat: number, lng: number, radiusKm: number) => void;
  onClearArea: () => void;
};

const DEFAULT_CENTER: [number, number] = [19.7515, 75.7139];

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function ServicesMapView({
  items,
  lat,
  lng,
  radiusKm,
  onSearchArea,
  onClearArea,
}: ServicesMapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const clusterGroupRef = useRef<L.LayerGroup | null>(null);
  const radiusRef = useRef(radiusKm);
  radiusRef.current = radiusKm;
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoError, setGeoError] = useState("");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const firstWithCoords = items.find(
      (i) => typeof i.latitude === "number" && typeof i.longitude === "number",
    );
    const initialCenter: [number, number] =
      lat !== null && lng !== null
        ? [lat, lng]
        : firstWithCoords
          ? [firstWithCoords.latitude!, firstWithCoords.longitude!]
          : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: lat !== null && lng !== null ? 10 : 7,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    const factory = (L as unknown as { markerClusterGroup?: (opts?: Record<string, unknown>) => L.LayerGroup }).markerClusterGroup;
    const clusterGroup = factory
      ? factory({
          showCoverageOnHover: false,
          spiderfyOnMaxZoom: true,
          maxClusterRadius: 40,
        }).addTo(map)
      : L.layerGroup().addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      onSearchArea(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6)),
        radiusRef.current,
      );
    });

    window.setTimeout(() => map.invalidateSize(), 100);

    mapRef.current = map;
    layerGroupRef.current = group;
    clusterGroupRef.current = clusterGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      clusterGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    const clusterGroup = clusterGroupRef.current;
    if (!map || !group || !clusterGroup) return;

    group.clearLayers();
    clusterGroup.clearLayers();

    if (lat !== null && lng !== null) {
      const circle = L.circle([lat, lng], {
        radius: radiusKm * 1000,
        color: "#a61b58",
        fillColor: "#a61b58",
        fillOpacity: 0.08,
        weight: 2,
      }).addTo(group);

      L.circleMarker([lat, lng], {
        radius: 7,
        color: "#ffffff",
        fillColor: "#a61b58",
        fillOpacity: 1,
        weight: 2,
      })
        .bindTooltip("Search center")
        .addTo(group);

      map.fitBounds(circle.getBounds(), { padding: [32, 32], maxZoom: 13 });
    }

    const validItems = items.filter((i) => {
      if (typeof i.latitude !== "number" || typeof i.longitude !== "number") return false;
      if (lat !== null && lng !== null) {
        return distanceKm(lat, lng, i.latitude, i.longitude) <= radiusKm;
      }
      return true;
    });

    validItems.forEach((item) => {
      const marker = L.marker([item.latitude!, item.longitude!], {
        icon: L.divIcon({
          className: "ek-map-pin",
          html: '<div style="width:16px;height:16px;border-radius:999px;background:#d91b60;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>',
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
      });

      const coverHtml = item.cover?.file_url
        ? `<img src="${item.cover.file_url}" alt="" style="width:100%;height:96px;object-fit:cover;border-radius:8px;margin-bottom:6px;display:block;" />`
        : "";

      const popupHtml = `
        <div style="min-width:200px;max-width:230px;font-family:inherit;">
          ${coverHtml}
          <strong style="display:block;font-size:14px;margin-bottom:2px;">${item.title}</strong>
          <span style="display:block;font-size:12px;color:#666;margin-bottom:4px;">${item.business_name}</span>
          <strong style="display:block;font-size:13px;color:#a61b58;margin-bottom:6px;">
            ${formatINR(item.price)} ${formatPriceUnit(item.price_unit)}
          </strong>
          <a href="/services/${item.id}" style="display:inline-block;padding:4px 10px;background:#a61b58;color:#fff;border-radius:6px;text-decoration:none;font-size:12px;font-weight:600;">
            View details →
          </a>
        </div>
      `;

      marker.bindPopup(popupHtml);
      clusterGroup.addLayer(marker);
    });

    if (lat === null || lng === null) {
      if (validItems.length > 0) {
        const bounds = L.latLngBounds(validItems.map((i) => [i.latitude!, i.longitude!]));
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
      }
    }
  }, [items, lat, lng, radiusKm]);

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported by your browser.");
      return;
    }
    setGeoBusy(true);
    setGeoError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoBusy(false);
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        onSearchArea(nextLat, nextLng, radiusKm);
        mapRef.current?.setView([nextLat, nextLng], 11);
      },
      (err) => {
        setGeoBusy(false);
        setGeoError(err.message || "Could not get your location.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  function handleSearchThisArea() {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    onSearchArea(
      Number(center.lat.toFixed(6)),
      Number(center.lng.toFixed(6)),
      radiusKm,
    );
  }

  return (
    <div className="card" style={{ padding: "0.85rem", display: "grid", gap: "0.75rem", borderRadius: "16px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={geoBusy}
            onClick={handleUseMyLocation}
          >
            {geoBusy ? "Locating…" : "📍 Use my location"}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleSearchThisArea}
          >
            🔍 Search this area
          </button>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.85rem" }}>
            <span className="text-muted">Radius:</span>
            <select
              value={radiusKm}
              onChange={(e) => {
                const nextRadius = Number(e.target.value);
                if (lat !== null && lng !== null) {
                  onSearchArea(lat, lng, nextRadius);
                } else {
                  const center = mapRef.current?.getCenter();
                  if (center) {
                    onSearchArea(Number(center.lat.toFixed(6)), Number(center.lng.toFixed(6)), nextRadius);
                  }
                }
              }}
              style={{
                width: "auto",
                minHeight: "32px",
                padding: "0.2rem 0.5rem",
                borderRadius: "8px",
                border: "1px solid var(--border)",
                background: "var(--surface)",
                font: "inherit",
              }}
            >
              <option value={10}>10 km</option>
              <option value={25}>25 km</option>
              <option value={50}>50 km</option>
              <option value={100}>100 km</option>
            </select>
          </label>
          {lat !== null && lng !== null && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClearArea}>
              Clear area
            </button>
          )}
        </div>
        <small className="text-muted">
          Click anywhere on the map to set search center · {items.filter((i) => i.latitude != null && i.longitude != null).length} pinned
        </small>
      </div>
      {geoError && <p className="alert alert-error" role="alert" style={{ margin: 0 }}>{geoError}</p>}
      <div
        ref={containerRef}
        style={{
          width: "100%",
          height: "460px",
          borderRadius: "12px",
          overflow: "hidden",
          border: "1px solid var(--border)",
        }}
      />
    </div>
  );
}
