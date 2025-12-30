// backend/src/algorithms/savings.js

import { haversineKm } from "./haversine.js";
import { DEPOT } from "../config/depot.js";

/**
 * Clarke-Wright Savings Algorithm
 * @param {Array} orders - List of orders (each with station_id, total_weight, etc)
 * @param {Array} fleet - Available vehicles (capacity_kg)
 * @param {Map} stationsById - Map of station data
 * @param {Number} rentalCost - Cost to rent an extra vehicle
 * @param {Number} rentalCapacity - Capacity of the rented vehicle (default 500)
 * @param {Boolean} isLimited - Whether we are restricted to the initial fleet
 * @param {Array} distanceMatrix - Optional 2D array of KMs [Depot, S1, S2...]
 * @param {Map} stationIdToIndex - Map<StationId, IndexInMatrix>
 */
export function solveVrpWithSavings(orders, fleet, stationsById, rentalCost = 200, rentalCapacity = 500, isLimited = false, limitedMode = "MAX_PACKAGE", distanceMatrix = null, stationIdToIndex = null) {
    // 0. Order Consolidation
    const consolidatedMap = new Map();
    for (const o of orders) {
        if (!consolidatedMap.has(o.station_id)) {
            consolidatedMap.set(o.station_id, {
                station_id: o.station_id,
                total_weight: 0,
                package_count: 0,
                subOrders: []
            });
        }
        const superOrder = consolidatedMap.get(o.station_id);
        superOrder.total_weight += Number(o.total_weight);
        superOrder.package_count += Number(o.package_count);
        superOrder.subOrders.push(o);
    }
    const consolidatedOrders = Array.from(consolidatedMap.values());

    // 1. Group orders by station
    const stationOrders = new Map();
    for (const o of consolidatedOrders) {
        stationOrders.set(o.station_id, [o]);
    }

    const activeStationIds = Array.from(stationOrders.keys());
    if (activeStationIds.length === 0) return [];

    // Helper: Get Distance
    function getDist(idA, idB) {
        if (distanceMatrix && stationIdToIndex) {
            const idxA = idA === 'DEPOT' ? 0 : stationIdToIndex.get(idA);
            const idxB = idB === 'DEPOT' ? 0 : stationIdToIndex.get(idB);
            if (idxA !== undefined && idxB !== undefined) {
                const val = distanceMatrix[idxA][idxB];
                if (val !== undefined && val !== null) return val;
            }
        }
        // Fallback
        let latA, lngA, latB, lngB;
        if (idA === 'DEPOT') { latA = DEPOT.lat; lngA = DEPOT.lng; } else { const s = stationsById.get(idA); latA = s.latitude; lngA = s.longitude; }
        if (idB === 'DEPOT') { latB = DEPOT.lat; lngB = DEPOT.lng; } else { const s = stationsById.get(idB); latB = s.latitude; lngB = s.longitude; }
        return haversineKm(latA, lngA, latB, lngB);
    }

    // 2. Distances from depot
    const distDepot = new Map();
    for (const sid of activeStationIds) {
        distDepot.set(sid, getDist('DEPOT', sid));
    }

    // 3. Calculate Savings
    const savings = [];
    for (let i = 0; i < activeStationIds.length; i++) {
        for (let j = i + 1; j < activeStationIds.length; j++) {
            const idA = activeStationIds[i];
            const idB = activeStationIds[j];
            const dAB = getDist(idA, idB);
            const val = distDepot.get(idA) + distDepot.get(idB) - dAB;
            savings.push({ a: idA, b: idB, val });
        }
    }
    savings.sort((x, y) => y.val - x.val);

    // 4. Initial Routes
    let routes = activeStationIds.map(sid => ({
        stations: [sid],
        weight: stationOrders.get(sid).reduce((sum, o) => sum + Number(o.total_weight), 0),
        packages: stationOrders.get(sid).reduce((sum, o) => sum + Number(o.package_count), 0),
        orders: [...stationOrders.get(sid)]
    }));

    // 5. Merge Routes (Clarke-Wright)
    for (const s of savings) {
        let routeA = routes.find(r => r.stations[0] === s.a || r.stations[r.stations.length - 1] === s.a);
        let routeB = routes.find(r => r.stations[0] === s.b || r.stations[r.stations.length - 1] === s.b);

        if (routeA && routeB && routeA !== routeB) {
            const isAEnd = routeA.stations[routeA.stations.length - 1] === s.a;
            const isBStart = routeB.stations[0] === s.b;
            const isAStart = routeA.stations[0] === s.a;
            const isBEnd = routeB.stations[routeB.stations.length - 1] === s.b;

            let mergedStations = null;
            if (isAEnd && isBStart) mergedStations = [...routeA.stations, ...routeB.stations];
            else if (isAEnd && isBEnd) mergedStations = [...routeA.stations, ...[...routeB.stations].reverse()];
            else if (isAStart && isBStart) mergedStations = [...[...routeA.stations].reverse(), ...routeB.stations];
            else if (isAStart && isBEnd) mergedStations = [...routeB.stations, ...routeA.stations];

            if (mergedStations) {
                const totalWeight = routeA.weight + routeB.weight;
                const maxCapacity = isLimited
                    ? Math.max(...fleet.map(t => t.capacity_kg))
                    : Math.max(...fleet.map(t => t.capacity_kg), rentalCapacity);

                if (totalWeight <= maxCapacity) {
                    routeA.stations = mergedStations;
                    routeA.weight = totalWeight;
                    routeA.packages += routeB.packages;
                    routeA.orders.push(...routeB.orders);
                    routes = routes.filter(r => r !== routeB);
                }
            }
        }
    }

    // 5.5. 2-OPT OPTIMIZATION ("THE FIXER")
    // Untangle routes by trying to swap edges.
    routes.forEach(route => {
        if (route.stations.length < 3) return; // Need at least 3 nodes to have meaningful swaps (excluding depot? well, path is D-S-S-D)

        // Construct full path for calculation: Depot -> S1 -> S2 -> ... -> Depot
        // We only optimize the [S1...Sn] order relative to Depot start/end.
        // Actually simplest is to treat Depot as node 0 and LAST.
        // But getDist handles 'DEPOT' string.

        const path = ['DEPOT', ...route.stations, 'DEPOT'];
        let improved = true;
        let bestDistance = calculateTotalDistance(path);

        while (improved) {
            improved = false;
            for (let i = 1; i < path.length - 2; i++) {
                for (let j = i + 1; j < path.length - 1; j++) {
                    // Try 2-opt swap: reverse segment from i to j
                    // New path: ... i-1 -> j -> j-1 ... i -> j+1 ...
                    const newPath = [...path];
                    const segment = newPath.slice(i, j + 1).reverse();
                    newPath.splice(i, segment.length, ...segment);

                    const newDist = calculateTotalDistance(newPath);
                    if (newDist < bestDistance) {
                        path.splice(0, path.length, ...newPath); // Apply swap
                        bestDistance = newDist;
                        improved = true;
                    }
                }
            }
        }

        // Update the route's stations with the optimized order (exclude Depots)
        route.stations = path.slice(1, path.length - 1);
    });

    function calculateTotalDistance(path) {
        let d = 0;
        for (let i = 0; i < path.length - 1; i++) {
            d += getDist(path[i], path[i + 1]);
        }
        return d;
    }


    // Sort internal trucks by capacity descending to fill big ones first
    const internalTrucks = [...fleet].sort((x, y) => Number(y.capacity_kg) - Number(x.capacity_kg));
    const resultVehicles = [];

    // Helper: Assign Order Queue to specific Trucks (Affinity-Based FFD)
    // Returns leftover orders
    function assignQueueToTrucks(currentOrderQueue, targetTrucks, isRentedPool) {
        currentOrderQueue.sort((a, b) => b.total_weight - a.total_weight);

        for (const truck of targetTrucks) {
            if (currentOrderQueue.length === 0) break;

            // Normalize load_kg. Stage 1 logic used load_kg, Stage 2 assumes load_kg exists.
            if (truck.load_kg === undefined) truck.load_kg = 0;

            let currentWeight = Number(truck.load_kg);
            const capacity = Number(truck.capacity_kg);
            const assignedOrders = truck.orders || [];
            const stationsForThisTruck = new Set(truck.stations || []);

            while (currentWeight < capacity && currentOrderQueue.length > 0) {
                let bestIdx = -1;
                let bestScore = -1;

                for (let i = 0; i < currentOrderQueue.length; i++) {
                    const so = currentOrderQueue[i];
                    const w = Number(so.total_weight);

                    if (currentWeight < capacity) {
                        let score = 0;
                        if (stationsForThisTruck.has(so.station_id)) score += 100;
                        else if (stationsForThisTruck.size > 0) {
                            for (const sid of stationsForThisTruck) {
                                if (getDist(sid, so.station_id) < 15) { score += 50; break; }
                            }
                        } else score += 1;
                        score -= (i * 0.0001); // Tie-breaker

                        // We consider ANY fit (Whole or Partial) as a candidate
                        if (currentWeight + w <= capacity) {
                            if (score > bestScore) { bestScore = score; bestIdx = i; }
                        } else {
                            if (score > bestScore) { bestScore = score; bestIdx = i; }
                        }
                    }
                }

                if (bestIdx === -1) break; // Nothing fits at all?

                const so = currentOrderQueue[bestIdx];
                const w = Number(so.total_weight);

                if (currentWeight + w <= capacity) {
                    // Fits Whole
                    stationsForThisTruck.add(so.station_id);
                    currentWeight += w;
                    assignedOrders.push(...(so.subOrders || [so]));
                    currentOrderQueue.splice(bestIdx, 1);
                } else {
                    // SPLIT Logic
                    let slack = capacity - currentWeight;
                    const fitSubOrders = [];
                    const leftSubOrders = [];

                    const subs = [...(so.subOrders || [so])].sort((a, b) => b.total_weight - a.total_weight);

                    // Try to fill slack
                    for (const sub of subs) {
                        const subW = Number(sub.total_weight);
                        if (subW <= slack && subW > 0) {
                            fitSubOrders.push(sub);
                            slack -= subW;
                            currentWeight += subW;
                        } else {
                            // Try splitting this subOrder
                            if (sub.package_count > 1 && slack > 0) {
                                let ratio = slack / subW;
                                let partialPackages = Math.floor(sub.package_count * ratio);
                                if (partialPackages === 0 && sub.package_count > 0) partialPackages = 1;

                                const partialWeight = slack; // Fill EXACTLY to capacity?

                                if (slack > 0) {
                                    const pOrder = { ...sub, total_weight: partialWeight, package_count: partialPackages, is_split: true };
                                    fitSubOrders.push(pOrder);

                                    sub.total_weight -= partialWeight;
                                    sub.package_count -= partialPackages;
                                    leftSubOrders.push(sub);

                                    currentWeight += partialWeight;
                                    slack = 0;
                                } else {
                                    leftSubOrders.push(sub);
                                }
                            } else {
                                leftSubOrders.push(sub);
                            }
                        }
                    }

                    if (fitSubOrders.length > 0) {
                        assignedOrders.push(...fitSubOrders);
                        stationsForThisTruck.add(so.station_id);
                    }

                    // Update SuperOrder with remaining
                    so.subOrders = leftSubOrders;
                    so.total_weight = leftSubOrders.reduce((s, x) => s + Number(x.total_weight), 0);
                    so.package_count = leftSubOrders.reduce((s, x) => s + Number(x.package_count), 0);

                    if (so.total_weight <= 0.01) { // EPSILON check
                        currentOrderQueue.splice(bestIdx, 1);
                    }

                    if (capacity - currentWeight < 0.1) {
                        break;
                    }
                }
            } // end while

            truck.load_kg = currentWeight;
            truck.orders = assignedOrders;
            truck.stations = Array.from(stationsForThisTruck);
        }
        return currentOrderQueue;
    }

    const totalWeightDemand = consolidatedOrders.reduce((s, o) => s + Number(o.total_weight), 0);
    const totalFleetCapacity = fleet.reduce((s, t) => s + Number(t.capacity_kg), 0);
    const isCapacitySufficient = totalWeightDemand <= totalFleetCapacity;

    if (!isLimited || isCapacitySufficient) {
        // SUFFICIENT / UNLIMITED MODE - 3 Stage Hybrid

        routes.sort((a, b) => b.weight - a.weight);

        // STAGE 1: Whole Routes -> Internal Trucks
        // Use 'load_kg' consistently
        const truckLoads = internalTrucks.map(t => ({ ...t, load_kg: 0, orders: [], stations: [], assignedRoutes: [] }));
        const unassignedRoutes = [];

        for (const r of routes) {
            let assigned = false;
            // Best Fit based on Slack
            // truck.capacity_kg - truck.load_kg - r.weight
            let validTrucks = truckLoads.filter(t => (Number(t.load_kg) + r.weight) <= Number(t.capacity_kg));
            validTrucks.sort((a, b) => (Number(a.capacity_kg) - Number(a.load_kg)) - (Number(b.capacity_kg) - Number(b.load_kg)));

            if (validTrucks.length > 0) {
                const target = validTrucks[0];
                target.load_kg += r.weight;
                target.stations.push(...r.stations);
                r.orders.forEach(so => target.orders.push(...(so.subOrders || [so])));
                assigned = true;
            } else {
                unassignedRoutes.push(r);
            }
        }

        // Populate resultVehicles with ALL internal trucks (even empty ones, they might get filled in Stage 2)
        for (const t of truckLoads) {
            resultVehicles.push(t);
        }

        // STAGE 2: Fill Leftovers -> Internal Slack
        let leftoverOrders = [];
        for (const r of unassignedRoutes) leftoverOrders.push(...r.orders);

        if (leftoverOrders.length > 0) {
            // Now we can safely filter by load_kg because we initialized it to 0
            const availableInternals = resultVehicles.filter(v => !v.is_rented && v.load_kg < v.capacity_kg);
            leftoverOrders = assignQueueToTrucks(leftoverOrders, availableInternals, false);
        }

        // STAGE 3: Rentals
        if (!isLimited && leftoverOrders.length > 0) {
            const rentalPool = [];
            while (leftoverOrders.length > 0) {
                const newRental = {
                    vehicle_number: fleet.length + rentalPool.length + resultVehicles.filter(x => x.is_rented).length + 1,
                    capacity_kg: rentalCapacity,
                    is_rented: true,
                    rental_cost: rentalCost,
                    load_kg: 0,
                    orders: [],
                    stations: []
                };
                rentalPool.push(newRental);

                const prevLen = leftoverOrders.length;
                leftoverOrders = assignQueueToTrucks(leftoverOrders, [newRental], true);

                if (newRental.load_kg > 0) {
                    resultVehicles.push(newRental);
                } else {
                    if (leftoverOrders.length === prevLen) break;
                }
            }
        }

    } else {
        // LIMITED / OVERFLOW
        let orderQueue = [];
        for (const r of routes) orderQueue.push(...r.orders);

        if (limitedMode === "MAX_PACKAGE") {
            orderQueue.sort((a, b) => Number(b.package_count) - Number(a.package_count));
        } else {
            orderQueue.sort((a, b) => Number(b.total_weight) - Number(a.total_weight));
        }

        const truckLoads = internalTrucks.map(t => ({ ...t, load_kg: 0, orders: [], stations: [] }));
        assignQueueToTrucks(orderQueue, truckLoads, false);

        for (const t of truckLoads) {
            if (t.load_kg > 0) resultVehicles.push(t);
        }
    }

    return resultVehicles.filter(v => v.load_kg > 0);
}
