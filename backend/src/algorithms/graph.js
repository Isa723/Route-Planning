import { haversineKm } from "./haversine.js";

const KOCAELI_CONNECTIONS = {
  "Izmit": ["Derince", "Kartepe", "Başiskele", "Kandira", "DEPOT"],
  "Derince": ["Izmit", "Körfez"],
  "Körfez": ["Derince", "Dilovasi"],
  "Dilovasi": ["Körfez", "Gebze"],
  "Gebze": ["Dilovasi", "Darica", "Çayırova"],
  "Darica": ["Gebze"],
  "Çayırova": ["Gebze"],
  "Kartepe": ["Izmit"],
  "Başiskele": ["Izmit", "Gölcük"],
  "Gölcük": ["Başiskele", "Karamürsel"],
  "Karamürsel": ["Gölcük"],
  "Kandira": ["Izmit"],
  "DEPOT": ["Izmit"]
};

export function buildStationGraph(stations) {
  const byId = new Map(stations.map((s) => [s.id, s]));
  const byName = new Map(stations.map((s) => [s.name.trim(), s]));

  const adj = new Map();
  for (const s of stations) adj.set(s.id, []);

  // Build edges based on manual connections
  for (const [fromName, neighbors] of Object.entries(KOCAELI_CONNECTIONS)) {
    const fromStation = byName.get(fromName);
    if (!fromStation) continue;

    for (const toName of neighbors) {
      const toStation = byName.get(toName);
      if (!toStation) continue;

      const w = haversineKm(
        fromStation.latitude,
        fromStation.longitude,
        toStation.latitude,
        toStation.longitude
      );

      // Avoid duplicates
      if (!adj.get(fromStation.id).find(e => e.to === toStation.id)) {
        adj.get(fromStation.id).push({ to: toStation.id, w });
      }
      if (!adj.get(toStation.id).find(e => e.to === fromStation.id)) {
        adj.get(toStation.id).push({ to: fromStation.id, w });
      }
    }
  }

  return { byId, adj };
}

export function dijkstraPath(graph, startId, endId) {
  const { adj } = graph;

  const dist = new Map();
  const prev = new Map();
  const visited = new Set();

  // small N => simple O(N^2) Dijkstra is fine
  const nodes = Array.from(adj.keys());
  for (const n of nodes) dist.set(n, Infinity);
  dist.set(startId, 0);

  while (true) {
    let u = null;
    let best = Infinity;
    for (const n of nodes) {
      if (visited.has(n)) continue;
      const d = dist.get(n);
      if (d < best) {
        best = d;
        u = n;
      }
    }
    if (u === null) break;
    if (u === endId) break;

    visited.add(u);
    const edges = adj.get(u) || [];
    for (const e of edges) {
      const nd = dist.get(u) + e.w;
      if (nd < dist.get(e.to)) {
        dist.set(e.to, nd);
        prev.set(e.to, u);
      }
    }
  }

  if (!isFinite(dist.get(endId))) {
    // fallback: direct segment (should not happen with kNeighbors>=3 and small graph)
    return { path: [startId, endId], distanceKm: Infinity };
  }

  const path = [];
  let cur = endId;
  while (cur !== undefined) {
    path.push(cur);
    if (cur === startId) break;
    cur = prev.get(cur);
  }
  path.reverse();

  return { path, distanceKm: dist.get(endId) };
}

export function expandStopsToPathPoints(graph, stopIds) {
  // stopIds includes depot at start and end
  // returns { pathPoints:[{lat,lng}], distanceKm }
  const { byId } = graph;

  let allIds = [];
  let totalKm = 0;

  for (let i = 0; i < stopIds.length - 1; i++) {
    const a = stopIds[i];
    const b = stopIds[i + 1];
    const { path, distanceKm } = dijkstraPath(graph, a, b);

    // merge paths without duplicating joints
    if (i === 0) allIds = allIds.concat(path);
    else allIds = allIds.concat(path.slice(1));

    // recompute segment distance from consecutive nodes (stable)
    for (let j = 0; j < path.length - 1; j++) {
      const s1 = byId.get(path[j]);
      const s2 = byId.get(path[j + 1]);
      totalKm += haversineKm(s1.latitude, s1.longitude, s2.latitude, s2.longitude);
    }
  }

  const pathPoints = allIds.map((id) => {
    const s = byId.get(id);
    return { lat: Number(s.latitude), lng: Number(s.longitude) };
  });

  return { pathPoints, distanceKm: Number(totalKm.toFixed(2)) };
}
