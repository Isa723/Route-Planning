import axios from "axios";
import { DEPOT } from "../config/depot.js";

// Call OSRM public API for road geometry between two coords
export async function fetchOsrmSegment(from, to) {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=simplified&geometries=geojson`;

  const res = await axios.get(url);
  const route = res.data?.routes?.[0];
  if (!route) {
    throw new Error("OSRM: no route found");
  }

  // distance in meters, coordinates = [lon, lat]
  return {
    distanceMeters: route.distance,
    points: route.geometry.coordinates.map(([lon, lat]) => ({
      lat,
      lng: lon,
    })),
  };
}

// Build full geometry for: Depot -> station1 -> ... -> stationN -> Depot
export async function buildGeometryWithOsrm(orderedStationIds, stationsById) {
  if (!orderedStationIds || orderedStationIds.length === 0) {
    return { path_points: [], distance_km: 0 };
  }

  const first = stationsById.get(orderedStationIds[0]);
  const last = stationsById.get(
    orderedStationIds[orderedStationIds.length - 1]
  );

  if (!first || !last) {
    throw new Error("Invalid station ids for OSRM geometry");
  }

  const legs = [];

  // Depot -> first station
  legs.push({
    from: { lat: DEPOT.lat, lng: DEPOT.lng },
    to: { lat: first.latitude, lng: first.longitude },
  });

  // Between stations
  for (let i = 0; i < orderedStationIds.length - 1; i++) {
    const a = stationsById.get(orderedStationIds[i]);
    const b = stationsById.get(orderedStationIds[i + 1]);
    if (!a || !b) continue;

    legs.push({
      from: { lat: a.latitude, lng: a.longitude },
      to: { lat: b.latitude, lng: b.longitude },
    });
  }

  // Last station -> Depot
  legs.push({
    from: { lat: last.latitude, lng: last.longitude },
    to: { lat: DEPOT.lat, lng: DEPOT.lng },
  });

  let allPoints = [];
  let totalMeters = 0;

  for (const leg of legs) {
    const seg = await fetchOsrmSegment(leg.from, leg.to);
    totalMeters += seg.distanceMeters;

    let pts = seg.points;
    if (allPoints.length > 0 && pts.length > 0) {
      // avoid duplicating joint points
      pts = pts.slice(1);
    }
    allPoints.push(...pts);
  }

  return {
    path_points: allPoints,
    distance_km: Number((totalMeters / 1000).toFixed(2)),
  };
}

// Fetch N x N Distance Matrix (in meters) from OSRM Table Service
// coords = [{ lat, lng }, ...]
// Returns: 2D array of distances in Kilometers (for consistency with rest of app)
export async function fetchDistanceMatrix(coords) {
  if (!coords || coords.length === 0) return [];

  // Format: lon,lat;lon,lat;...
  const coordString = coords.map(c => `${c.lng},${c.lat}`).join(';');
  // OSRM Public Table API (Note: Public demo server has limits, but should handle typical fleet size)
  const url = `https://router.project-osrm.org/table/v1/driving/${coordString}?annotations=distance`;

  try {
    const res = await axios.get(url);
    if (res.data && res.data.distances) {
      // Valid response. Convert meters to km.
      const matrixMeters = res.data.distances;
      // Map to KM
      const matrixKm = matrixMeters.map(row => row.map(meters => meters / 1000));
      return matrixKm;
    }
    throw new Error("Invalid OSRM Table response");
  } catch (err) {
    console.error("OSRM Table Error:", err.message);
    // Fallback or rethrow? 
    // For now, let's rethrow because we rely on this for accuracy. 
    // If it fails, we shouldn't silently revert to bad data without user knowing.
    throw new Error("Failed to fetch Road Distance Matrix. Network error or OSRM limit.");
  }
}
