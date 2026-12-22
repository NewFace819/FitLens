import { useCallback, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  AppState,
  type AppStateStatus,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { BodyProfileFields } from '../modules/profile/BodyProfileFields';
import {
  getBodyProfile,
  saveBodyProfile,
  validBodyValue,
  type BodyPatch,
  type BodyProfile,
} from '../modules/profile/body-profile';
import {
  type HealthConnectAdapter,
  nativeHealthConnectAdapter,
} from '../modules/health/health-connect';
import { saveOnboardingStep } from '../modules/onboarding/onboarding';
import {
  useAppFocusEffect,
  useAppNavigation,
  useScopedBackHandler,
} from '../navigation';
import { Mascot } from '../ui/components';

export type HealthConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'denied'
  | 'provider-update'
  | 'unavailable'
  | 'read-error'
  | 'connect-error';

export interface HealthIntroScreenProps {
  adapter?: HealthConnectAdapter;
}

export default function HealthIntroScreen({
  adapter = nativeHealthConnectAdapter,
}: HealthIntroScreenProps) {
  const nav = useAppNavigation();
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();

  const [connectionState, setConnectionState] =
    useState<HealthConnectionState>('idle');
  const [hasStepData, setHasStepData] = useState(false);
  const [body, setBody] = useState(getBodyProfile);
  const [imported, setImported] = useState<(keyof BodyProfile)[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isNativePending, setIsNativePending] = useState(false);
  const submittingRef = useRef(false);
  const connectingRef = useRef(false);
  const isNativeRequestPendingRef = useRef(false);
  const isScreenFocusedRef = useRef(true);
  const operationIdRef = useRef(0);
  const appStateRef = useRef<AppStateStatus>(
    (AppState.currentState as AppStateStatus) || 'active',
  );

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState<string | null>(
    null,
  );

  const isCompact = screenHeight < 680 || screenWidth < 360;

  // Silent check / refresh on mount, focus return, or foreground return (never prompts)
  const refreshSilently = useCallback(async () => {
    const opId = ++operationIdRef.current;

    try {
      const sdkStatus = await adapter.getSdkStatus();
      if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
        return;

      if (sdkStatus === 'unavailable') {
        setHasStepData(false);
        setConnectionState('unavailable');
        setStatusAnnouncement(prev =>
          prev === 'Waiting for your choice…' ||
          prev === 'Reading steps from Health Connect…'
            ? null
            : prev,
        );
        return;
      }
      if (sdkStatus === 'provider-update-required') {
        setHasStepData(false);
        setConnectionState('provider-update');
        setStatusAnnouncement(prev =>
          prev === 'Waiting for your choice…' ||
          prev === 'Reading steps from Health Connect…'
            ? null
            : prev,
        );
        return;
      }

      let isGranted = false;
      try {
        isGranted = await adapter.checkPermission();
      } catch {
        if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
          return;
        setErrorMessage(prev =>
          prev === 'Could not save progress. Please try again.'
            ? prev
            : 'Could not connect to Health Connect. Please try again.',
        );
        setConnectionState('connect-error');
        return;
      }

      if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
        return;

      if (isGranted) {
        try {
          const result = await adapter.getTodaySteps();
          if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
            return;
          setHasStepData(result.hasData && result.steps !== null);
          setConnectionState('connected');
          setErrorMessage(prev =>
            prev === 'Could not save progress. Please try again.' ? prev : null,
          );
        } catch {
          if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
            return;
          setErrorMessage(prev =>
            prev === 'Could not save progress. Please try again.'
              ? prev
              : 'Could not read your steps. Please try again.',
          );
          setConnectionState('read-error');
        }
      } else {
        // If permission is lost / revoked, clear the previous read result
        // If recovering from provider-update or unavailable, switch to ready-to-connect ('idle')
        setHasStepData(false);
        setConnectionState(prev => {
          if (prev === 'connected') return 'denied';
          if (
            prev === 'provider-update' ||
            prev === 'unavailable' ||
            prev === 'connecting'
          )
            return 'idle';
          return prev;
        });
        setStatusAnnouncement(prev =>
          prev === 'Waiting for your choice…' ||
          prev === 'Reading steps from Health Connect…'
            ? null
            : prev,
        );
      }
    } catch {
      if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
        return;
      setConnectionState('unavailable');
    }
  }, [adapter]);

  // Handle Android foreground return from settings or provider installer
  const handleAppStateChange = useCallback(
    (nextState: AppStateStatus) => {
      const previousState = appStateRef.current;
      appStateRef.current = nextState;

      if (
        typeof previousState === 'string' &&
        /inactive|background/.test(previousState) &&
        nextState === 'active' &&
        isScreenFocusedRef.current &&
        !connectingRef.current &&
        !submittingRef.current &&
        !isNativeRequestPendingRef.current
      ) {
        refreshSilently();
      }
    },
    [refreshSilently],
  );

  // Focus effect: registers listeners and initiates silent refresh
  useAppFocusEffect(
    useCallback(() => {
      isScreenFocusedRef.current = true;
      operationIdRef.current++;
      connectingRef.current = false;
      setIsNativePending(isNativeRequestPendingRef.current);

      // On re-entry, clear waiting UI from any abandoned operation
      setConnectionState(prev => (prev === 'connecting' ? 'idle' : prev));
      setStatusAnnouncement(prev =>
        prev === 'Waiting for your choice…' ||
        prev === 'Reading steps from Health Connect…'
          ? null
          : prev,
      );

      const subscription = AppState.addEventListener(
        'change',
        handleAppStateChange,
      );

      if (!submittingRef.current) {
        refreshSilently();
      }

      return () => {
        isScreenFocusedRef.current = false;
        operationIdRef.current++;
        connectingRef.current = false;
        setConnectionState(prev => (prev === 'connecting' ? 'idle' : prev));
        setStatusAnnouncement(prev =>
          prev === 'Waiting for your choice…' ||
          prev === 'Reading steps from Health Connect…'
            ? null
            : prev,
        );
        subscription?.remove?.();
      };
    }, [handleAppStateChange, refreshSilently]),
  );

  const handleConnect = async () => {
    if (
      connectingRef.current ||
      isSubmitting ||
      submittingRef.current ||
      isNativeRequestPendingRef.current
    ) {
      return;
    }

    const opId = ++operationIdRef.current;
    connectingRef.current = true;
    isNativeRequestPendingRef.current = true;
    setIsNativePending(true);
    setConnectionState('connecting');
    setErrorMessage(null);
    setStatusAnnouncement('Waiting for your choice…');

    try {
      let granted = false;
      try {
        granted = await (adapter.requestProfilePermissions
          ? adapter.requestProfilePermissions()
          : adapter.requestPermission());
      } finally {
        isNativeRequestPendingRef.current = false;
        setIsNativePending(false);
      }

      if (opId !== operationIdRef.current || !isScreenFocusedRef.current) {
        if (
          isScreenFocusedRef.current &&
          !submittingRef.current &&
          !connectingRef.current
        ) {
          refreshSilently();
        }
        return;
      }

      // Each granted measurement is independent from the step permission. Never replace manual entries.
      if (adapter.getBodyMeasurements) {
        try {
          const measurements = await adapter.getBodyMeasurements();
          if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
            return;
          const existing = getBodyProfile();
          const patch: BodyPatch = {};
          for (const key of ['heightCm', 'weightKg'] as const) {
            const value = measurements[key];
            if (existing[key] == null && validBodyValue(key, value))
              patch[key] = value;
          }
          if (Object.keys(patch).length && (await saveBodyProfile(patch))) {
            if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
              return;
            setBody(getBodyProfile());
            setImported(previous => [
              ...new Set([
                ...previous,
                ...(Object.keys(patch) as (keyof BodyProfile)[]),
              ]),
            ]);
          }
        } catch {
          /* step permission and manual entry are still usable */
        }
      }
      if (granted) {
        setStatusAnnouncement('Reading steps from Health Connect…');
        try {
          const stepsResult = await adapter.getTodaySteps();
          if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
            return;
          setHasStepData(stepsResult.hasData && stepsResult.steps !== null);
          setConnectionState('connected');
          setStatusAnnouncement(null);
        } catch {
          if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
            return;
          setErrorMessage('Could not read your steps. Please try again.');
          setConnectionState('read-error');
          setStatusAnnouncement(null);
        }
      } else {
        setConnectionState('denied');
        // The denied banner already shows this sentence; announce it for screen readers
        // instead of printing it a second time in the status line.
        setStatusAnnouncement(null);
        AccessibilityInfo.announceForAccessibility('Step access wasn’t granted.');
      }
    } catch {
      if (opId !== operationIdRef.current || !isScreenFocusedRef.current) {
        if (
          isScreenFocusedRef.current &&
          !submittingRef.current &&
          !connectingRef.current
        ) {
          refreshSilently();
        }
        return;
      }
      setErrorMessage('Could not connect to Health Connect. Please try again.');
      setConnectionState('connect-error');
      setStatusAnnouncement(null);
    } finally {
      isNativeRequestPendingRef.current = false;
      setIsNativePending(false);
      if (opId === operationIdRef.current) {
        connectingRef.current = false;
      }
    }
  };

  // Retry reading steps directly without triggering permission dialog
  const handleRetryRead = async () => {
    if (
      connectingRef.current ||
      isSubmitting ||
      submittingRef.current ||
      isNativeRequestPendingRef.current
    ) {
      return;
    }

    const opId = ++operationIdRef.current;
    connectingRef.current = true;
    setErrorMessage(null);
    setStatusAnnouncement('Reading steps from Health Connect…');

    try {
      const stepsResult = await adapter.getTodaySteps();
      if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
        return;

      setHasStepData(stepsResult.hasData && stepsResult.steps !== null);
      setConnectionState('connected');
      setStatusAnnouncement(null);
    } catch {
      if (opId !== operationIdRef.current || !isScreenFocusedRef.current)
        return;
      setErrorMessage('Could not read your steps. Please try again.');
      setConnectionState('read-error');
      setStatusAnnouncement(null);
    } finally {
      if (opId === operationIdRef.current) {
        connectingRef.current = false;
      }
    }
  };

  const handleOpenProvider = async () => {
    if (
      connectingRef.current ||
      isSubmitting ||
      submittingRef.current ||
      isNativeRequestPendingRef.current
    ) {
      return;
    }
    try {
      const ok = await adapter.openHealthConnectProvider();
      if (!ok) {
        setErrorMessage(
          'Could not open store. Please search for Health Connect in Google Play.',
        );
      }
    } catch {
      setErrorMessage(
        'Could not open store. Please search for Health Connect in Google Play.',
      );
    }
  };

  const handleBack = useCallback(async () => {
    if (isSubmitting || submittingRef.current) return;

    operationIdRef.current++;
    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const ok = await saveOnboardingStep('greeting');
      if (ok) {
        if (nav.canGoBack()) {
          nav.goBack();
        } else {
          nav.reset({
            index: 0,
            routes: [{ name: 'Greeting' }],
          });
        }
      } else {
        setErrorMessage('Could not save progress. Please try again.');
        setConnectionState(prev => (prev === 'connecting' ? 'idle' : prev));
        setStatusAnnouncement(prev =>
          prev === 'Waiting for your choice…' ? null : prev,
        );
        connectingRef.current = false;
      }
    } catch {
      setErrorMessage('Could not save progress. Please try again.');
      setConnectionState(prev => (prev === 'connecting' ? 'idle' : prev));
      setStatusAnnouncement(prev =>
        prev === 'Waiting for your choice…' ? null : prev,
      );
      connectingRef.current = false;
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [isSubmitting, nav]);

  const handleProceed = async () => {
    if (isSubmitting || submittingRef.current) return;

    operationIdRef.current++;
    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const ok = await saveOnboardingStep('notifications');
      if (ok) {
        nav.navigate('NotificationsIntro');
      } else {
        setErrorMessage('Could not save progress. Please try again.');
        setConnectionState(prev => (prev === 'connecting' ? 'idle' : prev));
        setStatusAnnouncement(prev =>
          prev === 'Waiting for your choice…' ? null : prev,
        );
        connectingRef.current = false;
      }
    } catch {
      setErrorMessage('Could not save progress. Please try again.');
      setConnectionState(prev => (prev === 'connecting' ? 'idle' : prev));
      setStatusAnnouncement(prev =>
        prev === 'Waiting for your choice…' ? null : prev,
      );
      connectingRef.current = false;
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  useScopedBackHandler(
    useCallback(() => {
      if (submittingRef.current || isSubmitting) {
        return true;
      }
      handleBack();
      return true;
    }, [handleBack, isSubmitting]),
  );

  const isConnecting = connectionState === 'connecting';
  const isConnected = connectionState === 'connected';
  const visibleStatus = isConnected
    ? hasStepData
      ? 'Health Connect connected.'
      : 'Health Connect connected. Your activity data isn’t available here yet.'
    : statusAnnouncement;

  const connectLabel =
    connectionState === 'provider-update'
      ? 'Update Health Connect'
      : ['read-error', 'connect-error', 'denied'].includes(connectionState)
      ? 'Try again'
      : 'Connect to Health Connect';
  const blocked = isConnecting || isSubmitting || isNativePending;
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.screenLayout}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            accessibilityState={{ disabled: isSubmitting }}
            disabled={isSubmitting}
            onPress={handleBack}
            style={styles.backButton}
          >
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path
                d="m14 5-7 7 7 7"
                stroke="#273046"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </Svg>
          </Pressable>
          <Text style={styles.brand}>FITLENS</Text>
        </View>
        <ScrollView
          style={styles.scrollBody}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.introHeading}>
            <View style={styles.introText}>
              <Text
                accessibilityRole="header"
                style={[styles.heading, isCompact && styles.headingCompact]}
              >
                Health & activity.
              </Text>
              <Text style={styles.subtitle}>
                Set up activity tracking and estimates.
              </Text>
            </View>
            <View
              accessibilityElementsHidden
              aria-hidden
              style={styles.mascotSmall}
            >
              <Mascot mood={isConnected ? 'content' : 'calm'} size={64} />
            </View>
          </View>
          <View style={styles.connectionCard}>
            <View style={styles.connectionHeader}>
              <View style={styles.healthIcon}>
                <Svg width={24} height={24} viewBox="0 0 24 24">
                  <Path
                    d="M20 5c-3-3-7-1-8 2-1-3-5-5-8-2-5 5 4 12 8 15 4-3 13-10 8-15ZM4 12h4l2-3 3 6 2-3h5"
                    fill="none"
                    stroke="#4F68D5"
                    strokeWidth={1.7}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
              <View style={styles.introText}>
                <Text style={styles.connectionTitle}>Health Connect</Text>
                <Text style={styles.noticeMessage}>
                  Read steps and optionally import height and weight.
                </Text>
              </View>
              {isConnected && <Text style={styles.connectedMark}>✓</Text>}
            </View>
            {visibleStatus && (
              <Text style={styles.statusText} accessibilityLiveRegion="polite">
                {visibleStatus}
              </Text>
            )}
            {connectionState === 'denied' && (
              <Text style={styles.noticeMessage}>
                Step access wasn’t granted.
              </Text>
            )}
            {connectionState === 'provider-update' && (
              <Text style={styles.noticeMessage}>
                Health Connect needs to be installed or updated.
              </Text>
            )}
            {connectionState === 'unavailable' && (
              <Text style={styles.noticeMessage}>
                Health Connect isn’t available on this device.
              </Text>
            )}
            {errorMessage && (
              <Text style={styles.errorText} accessibilityRole="alert">
                {errorMessage}
              </Text>
            )}
            {!isConnected && connectionState !== 'unavailable' && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={connectLabel}
                accessibilityState={{ disabled: blocked }}
                disabled={blocked}
                onPress={
                  connectionState === 'provider-update'
                    ? handleOpenProvider
                    : connectionState === 'read-error'
                    ? handleRetryRead
                    : handleConnect
                }
                style={[
                  styles.connectButton,
                  blocked && styles.primaryButtonDisabled,
                ]}
              >
                {isConnecting ? (
                  <ActivityIndicator size="small" color="#4F68D5" />
                ) : (
                  <Text style={styles.connectText}>{connectLabel}</Text>
                )}
              </Pressable>
            )}
            {isConnected &&
              adapter.requestProfilePermissions &&
              (!body.heightCm || !body.weightKg) && (
                <Pressable
                  accessibilityRole="button"
                  disabled={blocked}
                  onPress={handleConnect}
                  style={styles.connectButton}
                >
                  <Text style={styles.connectText}>
                    Import body measurements
                  </Text>
                </Pressable>
              )}
          </View>
          <View style={styles.bodyHeading}>
            <Text style={styles.connectionTitle}>Body profile</Text>
            <Text style={styles.noticeMessage}>
              For calorie and distance estimates, and muscle maps.
            </Text>
          </View>
          <BodyProfileFields
            profile={body}
            imported={imported}
            disabled={blocked}
            onChange={async patch => {
              const ok = await saveBodyProfile(patch);
              if (ok) {
                setBody(getBodyProfile());
                setImported(prev => prev.filter(key => !(key in patch)));
              }
              return ok;
            }}
          />
          <Text style={styles.privacyNote}>
            All fields are optional. You choose what to share.
          </Text>
        </ScrollView>
        <View style={styles.actionSection}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isConnected ? 'Continue' : 'Continue without connecting'
            }
            accessibilityState={{ disabled: isSubmitting }}
            disabled={isSubmitting}
            onPress={handleProceed}
            style={[
              styles.primaryButton,
              isCompact && styles.primaryButtonCompact,
              isSubmitting && styles.primaryButtonDisabled,
            ]}
          >
            <Text style={styles.primaryButtonText}>Continue</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F7F3EC' },
  screenLayout: { flex: 1, paddingHorizontal: 26, paddingBottom: 20 },
  scrollBody: { flex: 1 },
  scrollContent: { paddingTop: 10, paddingBottom: 14, gap: 15 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    gap: 14,
    minHeight: 44,
  },
  backButton: {
    width: 44,
    height: 44,
    marginLeft: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    fontSize: 13,
    letterSpacing: 3,
    fontWeight: '800',
    color: '#273046',
  },
  introHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  introText: { flex: 1, minWidth: 0 },
  heading: {
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -1,
    color: '#273046',
  },
  headingCompact: { fontSize: 30, lineHeight: 34 },
  subtitle: { fontSize: 15, lineHeight: 21, color: '#505B70', marginTop: 7 },
  mascotSmall: {
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectionCard: {
    backgroundColor: '#FFFEFC',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E4E0D9',
    padding: 14,
    gap: 10,
  },
  connectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  healthIcon: {
    width: 41,
    height: 41,
    borderRadius: 14,
    backgroundColor: '#E6EBFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectionTitle: { fontSize: 17, fontWeight: '800', color: '#273046' },
  noticeMessage: {
    fontSize: 13,
    lineHeight: 18,
    color: '#505B70',
    marginTop: 3,
  },
  connectedMark: { fontSize: 22, color: '#367649', fontWeight: '800' },
  statusText: { fontSize: 13, lineHeight: 18, color: '#367649' },
  errorText: { fontSize: 13, lineHeight: 18, color: '#8A3D28' },
  connectButton: {
    minHeight: 43,
    borderRadius: 13,
    backgroundColor: '#E8ECFB',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  connectText: { fontSize: 14, fontWeight: '700', color: '#4057BD' },
  bodyHeading: { gap: 2 },
  privacyNote: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    color: '#6A788F',
  },
  actionSection: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#D7D1C6',
  },
  primaryButton: {
    minHeight: 56,
    borderRadius: 18,
    backgroundColor: '#4F68D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonCompact: { minHeight: 48 },
  primaryButtonDisabled: { opacity: 0.6 },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
