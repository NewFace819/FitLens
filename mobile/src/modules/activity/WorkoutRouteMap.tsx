import React, { memo, useState } from 'react';
import {
  Camera,
  CircleLayer,
  LineLayer,
  type CircleLayerStyle,
  type LineLayerStyle,
  MapView,
  ShapeSource,
} from '@maplibre/maplibre-react-native';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { workoutRouteGeometry } from './workout-route';

import mapStyle from './workout-map-style.json';

const lineStyle = {
  lineCap: 'round',
  lineJoin: 'round',
} satisfies LineLayerStyle;

const outlineStyle: LineLayerStyle = {
  ...lineStyle,
  lineWidth: 6.5,
  lineColor: '#fff',
};

const finishMarker: CircleLayerStyle = {
  circleRadius: 7,
  circleColor: '#EE535C',
  circleStrokeWidth: 1.5,
  circleStrokeColor: '#fff',
};

const startMarker: CircleLayerStyle = {
  ...finishMarker,
  circleRadius: 3.8,
  circleColor: '#00B365',
};

export const WorkoutRouteMap = memo(function RouteMap({
  geometry,
  expanded = false,
  onExpand,
}: {
  geometry: NonNullable<ReturnType<typeof workoutRouteGeometry>>;
  expanded?: boolean;
  onExpand?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  return (
    <View style={styles.container}>
      {!failed && (
        <MapView
          key={attempt}
          style={StyleSheet.absoluteFill}
          mapStyle={mapStyle}
          surfaceView={false}
          preferredFramesPerSecond={expanded ? 60 : 30}
          scrollEnabled={expanded}
          zoomEnabled={expanded}
          rotateEnabled={false}
          pitchEnabled={false}
          attributionEnabled={false}
          logoEnabled={false}
          compassEnabled={false}
          onDidFailLoadingMap={() => setFailed(true)}
          onPress={onExpand}
        >
          <Camera
            bounds={geometry.bounds}
            padding={{
              paddingTop: expanded ? 100 : 36,
              paddingBottom: expanded ? 120 : 109,
              paddingLeft: 26,
              paddingRight: 26,
            }}
            animationMode="moveTo"
            animationDuration={0}
            maxZoomLevel={18}
          />
          {geometry.lines.map(({ line, gradient }, index) => (
            <ShapeSource
              key={index}
              id={'workout-route-' + index}
              shape={line}
              lineMetrics
            >
              <LineLayer
                id={'workout-route-outline-' + index}
                style={outlineStyle}
              />
              <LineLayer
                id={'workout-route-core-' + index}
                style={{ ...lineStyle, lineGradient: gradient, lineWidth: 3.5 }}
              />
            </ShapeSource>
          ))}
          <ShapeSource
            id="workout-route-pins"
            shape={{ type: 'FeatureCollection', features: geometry.markers }}
          >
            <CircleLayer
              id="workout-route-end"
              filter={['==', ['get', 'end'], true]}
              style={finishMarker}
            />
            <CircleLayer
              id="workout-route-start"
              filter={['==', ['get', 'end'], false]}
              style={startMarker}
            />
          </ShapeSource>
        </MapView>
      )}
      {failed && (
        <Pressable
          accessibilityRole="button"
          style={styles.retry}
          onPress={() => {
            setAttempt(attempt + 1);
            setFailed(false);
          }}
        >
          <Text style={styles.retryText}>Map unavailable · Retry</Text>
        </Pressable>
      )}
    </View>
  );
});

export function MapCredits({ expanded }: { expanded?: boolean }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Map copyright and attribution"
      onPress={() =>
        Linking.openURL('https://www.openstreetmap.org/copyright').catch(
          () => undefined,
        )
      }
      style={[styles.credits, expanded && styles.creditsExpanded]}
    >
      <Text style={styles.creditText}>
        {expanded
          ? '© OpenStreetMap · © OpenMapTiles · OpenFreeMap'
          : '© OpenStreetMap\nOpenFreeMap · © OpenMapTiles'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#E7EFE9',
  },
  retry: { alignSelf: 'center', marginTop: 100, padding: 12 },
  retryText: { fontSize: 14, color: '#27545D' },
  credits: {
    position: 'absolute',
    top: 59,
    left: 16,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: '#FAFAF8D9',
    borderRadius: 4,
  },
  creditsExpanded: { top: undefined, left: undefined, bottom: 22, right: 12 },
  creditText: {
    color: '#4A544D',
    fontSize: 9,
    lineHeight: 11,
    includeFontPadding: false,
  },
});
