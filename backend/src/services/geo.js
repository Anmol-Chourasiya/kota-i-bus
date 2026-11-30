const EARTH_RADIUS_M = 6371000;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function toDeg(rad) {
  return (rad * 180) / Math.PI;
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeBearing(lat1, lng1, lat2, lng2) {
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function polylineMetrics(points) {
  const cumulative = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineMeters(
      points[i - 1][0],
      points[i - 1][1],
      points[i][0],
      points[i][1]
    );
    cumulative.push(total);
  }
  return { cumulative, totalDistanceM: Math.round(total) };
}

function interpolateAlongPolyline(points, targetDistanceM) {
  if (!points || points.length === 0) {
    return { lat: 25.18, lng: 75.86, bearing: 0, distanceM: 0, finished: true };
  }
  if (points.length === 1) {
    return { lat: points[0][0], lng: points[0][1], bearing: 0, distanceM: 0, finished: true };
  }

  const { cumulative, totalDistanceM } = polylineMetrics(points);
  if (targetDistanceM <= 0) {
    return {
      lat: points[0][0],
      lng: points[0][1],
      bearing: computeBearing(points[0][0], points[0][1], points[1][0], points[1][1]),
      distanceM: 0,
      finished: false,
    };
  }
  if (targetDistanceM >= totalDistanceM) {
    const n = points.length;
    return {
      lat: points[n - 1][0],
      lng: points[n - 1][1],
      bearing: computeBearing(points[n - 2][0], points[n - 2][1], points[n - 1][0], points[n - 1][1]),
      distanceM: totalDistanceM,
      finished: true,
    };
  }

  for (let i = 1; i < points.length; i++) {
    if (cumulative[i] >= targetDistanceM) {
      const segStart = cumulative[i - 1];
      const segLen = Math.max(cumulative[i] - segStart, 0.001);
      const t = (targetDistanceM - segStart) / segLen;
      const lat = points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t;
      const lng = points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t;
      const bearing = computeBearing(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]);
      return { lat, lng, bearing, distanceM: targetDistanceM, finished: false };
    }
  }

  const last = points[points.length - 1];
  return { lat: last[0], lng: last[1], bearing: 0, distanceM: totalDistanceM, finished: true };
}

function snapPointToPolyline(lat, lng, points) {
  if (!points || points.length < 2) {
    return { snappedLat: lat, snappedLng: lng, distanceAlongM: 0, lateralErrorM: 0, bearing: 0 };
  }

  const { cumulative } = polylineMetrics(points);
  let best = {
    snappedLat: points[0][0],
    snappedLng: points[0][1],
    distanceAlongM: 0,
    lateralErrorM: Infinity,
    bearing: 0,
  };

  for (let i = 0; i < points.length - 1; i++) {
    const [aLat, aLng] = points[i];
    const [bLat, bLng] = points[i + 1];
    const dx = bLat - aLat;
    const dy = bLng - aLng;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 0) {
      t = Math.max(0, Math.min(1, ((lat - aLat) * dx + (lng - aLng) * dy) / lenSq));
    }
    const projLat = aLat + t * dx;
    const projLng = aLng + t * dy;
    const errM = haversineMeters(lat, lng, projLat, projLng);
    if (errM < best.lateralErrorM) {
      const segDist = cumulative[i + 1] - cumulative[i];
      best = {
        snappedLat: projLat,
        snappedLng: projLng,
        distanceAlongM: Math.round(cumulative[i] + t * segDist),
        lateralErrorM: Math.round(errM),
        bearing: computeBearing(aLat, aLng, bLat, bLng),
      };
    }
  }
  return best;
}

module.exports = {
  haversineMeters,
  computeBearing,
  polylineMetrics,
  interpolateAlongPolyline,
  snapPointToPolyline,
};
