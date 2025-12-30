import { MapContainer, TileLayer, Polyline, Marker, Popup } from "react-leaflet";
import L from "leaflet";

// Fix default marker icon so it works in Vite (kept in case you add markers later)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

export default function MapView({ routes, stations = [] }) {
  // routes = [{ path_points: [...] }]
  // stations = [{ id, name, latitude, longitude }]
  if (!routes || routes.length === 0) return null;

  const normalizePoints = (pp) => {
    if (!pp) return [];
    if (typeof pp === "string") {
      try {
        const parsed = JSON.parse(pp);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return Array.isArray(pp) ? pp : [];
  };

  const normalizedRoutes = routes.map((r) => ({
    path_points: normalizePoints(r.path_points),
    color: r.color
  }));

  if (
    !normalizedRoutes[0].path_points ||
    normalizedRoutes[0].path_points.length === 0
  ) {
    return (
      <div className="mt-3 alert alert-warning">
        No route points to display.
      </div>
    );
  }

  const first = normalizedRoutes[0].path_points[0];

  return (
    <div className="mt-3">
      <MapContainer
        center={[first.lat, first.lng]}
        zoom={10}
        style={{ height: "500px", width: "100%" }}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        {normalizedRoutes.map((r, idx) => (
          <Polyline
            key={idx}
            positions={r.path_points.map((p) => [p.lat, p.lng])}
            color={r.color || "blue"}
            weight={5}
            opacity={0.7}
          />
        ))}

        {stations.map((s) => (
          <Marker key={s.id} position={[s.latitude, s.longitude]}>
            <Popup>{s.name}</Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
