import type { LineLayerStyle } from '@maplibre/maplibre-react-native';
import type { Feature, LineString, Point } from 'geojson';

export type RoutePoint = [
  longitude: number,
  latitude: number,
  elapsedMs: number,
  newLeg?: true,
];

function routeDistance(a: RoutePoint, b: RoutePoint) {
  const radians = Math.PI / 180;
  const latitude = (b[1] - a[1]) * radians;
  const rawLongitude = b[0] - a[0];
  const longitude = (((rawLongitude + 540) % 360) - 180) * radians;
  return (
    6371000 *
    2 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(latitude / 2) ** 2 +
            Math.cos(a[1] * radians) *
              Math.cos(b[1] * radians) *
              Math.sin(longitude / 2) ** 2,
        ),
      ),
    )
  );
}

const palette = ['#F48237', '#F3C92C', '#B8CD26', '#55C347', '#079E65'];

export function workoutRouteGeometry(points: RoutePoint[]) {
  const legs: RoutePoint[][] = [];
  let current: RoutePoint[] = [];
  for (const point of points) {
    if (point[3] && current.length) {
      if (current.length > 1) legs.push(current);
      current = [];
    }
    current.push(point);
  }
  if (current.length > 1) legs.push(current);
  if (!legs.length) return null;

  const distances = legs.map(leg =>
    leg.map((p, index) => (index ? routeDistance(leg[index - 1], p) : 0)),
  );
  const total = distances.flat().reduce((a, b) => a + b, 0);
  const totalSeconds = legs.reduce(
    (sum, leg) => sum + (leg[leg.length - 1][2] - leg[0][2]) / 1000,
    0,
  );
  if (total <= 1 || totalSeconds <= 0) return null;
  const average = total / totalSeconds;
  const origin = legs[0][0][0];
  const position = ([lng, lat]: RoutePoint) => [
    origin + ((lng - origin + 540) % 360) - 180,
    Math.max(-85, Math.min(85, lat)),
  ];
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;
  const lines = legs
    .map((leg, legIndex) => {
      const meters = distances[legIndex];
      const cumulative = meters.reduce<number[]>((sum, value, index) => {
        sum.push(value + (sum[index - 1] ?? 0));
        return sum;
      }, []);
      const length = cumulative[cumulative.length - 1];
      if (length < 1) return null;
      const coordinates = leg.map(point => {
        const [lng, lat] = position(point);
        west = Math.min(west, lng);
        east = Math.max(east, lng);
        south = Math.min(south, lat);
        north = Math.max(north, lat);
        return [lng, lat];
      });
      const gradient: Array<number | string> = [];
      const stops = Math.min(28, Math.max(2, Math.ceil(length / 65)));
      let center = 0;
      for (let step = 0; step <= stops; step++) {
        const target = (step / stops) * length;
        while (center < cumulative.length - 1 && cumulative[center] < target)
          center++;
        let left = Math.max(0, center - 1);
        let right = Math.min(leg.length - 1, center + 1);
        while (left > 0 && target - cumulative[left] < 20) left--;
        while (right < leg.length - 1 && cumulative[right] - target < 20)
          right++;
        const seconds = (leg[right][2] - leg[left][2]) / 1000;
        const relative =
          seconds > 0
            ? (cumulative[right] - cumulative[left]) / seconds / average
            : 1;
        const color = Math.max(
          0,
          Math.min(4, Math.round((relative - 0.75) * 8)),
        );
        gradient.push(step / stops, palette[color]);
      }
      return {
        line: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates },
        } as Feature<LineString>,
        gradient: [
          'interpolate',
          ['linear'],
          ['line-progress'],
          ...gradient,
        ] as LineLayerStyle['lineGradient'],
      };
    })
    .filter(line => line !== null);

  if (!lines.length) return null;
  const first = lines[0].line.geometry.coordinates[0];
  const lastLine = lines[lines.length - 1].line.geometry.coordinates;
  const last = lastLine[lastLine.length - 1];
  const mark = (coordinate: number[], end: boolean): Feature<Point> => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: coordinate },
    properties: { end },
  });
  return {
    lines,
    markers: [mark(last, true), mark(first, false)],
    bounds: {
      ne: [east + 0.00004, north + 0.00004],
      sw: [west - 0.00004, south - 0.00004],
    },
  };
}
