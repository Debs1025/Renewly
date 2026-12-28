import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import { lightColors, radius } from '../theme/tokens';

const RENEWLY_LOGO = require('../../assets/renewly-logo.png') as number;

interface AppSplashAnimationProps {
  onFinish: () => void;
}

/**
 * Choreographed 4-act opening animation on a crisp white canvas:
 * 1. Center emerald pulse expands
 * 2. Circular Renewly logo performs a full -180deg renewal spin + spring settle
 *    while two thin emerald ripples radiate outward
 * 3. Brand tagline glides up smoothly beneath the logo
 * 4. Soft upward lift & fade into the app
 */
export function AppSplashAnimation({ onFinish }: AppSplashAnimationProps) {
  const useNative = Platform.OS !== 'web';

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerTranslateY = useRef(new Animated.Value(0)).current;

  const seedScale = useRef(new Animated.Value(0)).current;
  const seedOpacity = useRef(new Animated.Value(1)).current;

  const logoScale = useRef(new Animated.Value(0.25)).current;
  const logoSpin = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;

  const rippleOneScale = useRef(new Animated.Value(0.6)).current;
  const rippleOneOpacity = useRef(new Animated.Value(0)).current;
  const rippleTwoScale = useRef(new Animated.Value(0.6)).current;
  const rippleTwoOpacity = useRef(new Animated.Value(0)).current;

  const copyOpacity = useRef(new Animated.Value(0)).current;
  const copyTranslateY = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    let cancelled = false;

    const sequence = Animated.sequence([
      // Brief pause so the first frame renders cleanly on web & mobile
      Animated.delay(140),

      // Act 1: Emerald seed dot pops in at center
      Animated.spring(seedScale, {
        toValue: 1,
        friction: 5,
        tension: 120,
        useNativeDriver: useNative,
      }),

      // Act 2: Seed bursts into the circular Renewly logo with a -180deg renewal spin + dual ripples
      Animated.parallel([
        Animated.timing(seedOpacity, {
          toValue: 0,
          duration: 240,
          useNativeDriver: useNative,
        }),
        Animated.timing(seedScale, {
          toValue: 2.2,
          duration: 300,
          easing: Easing.out(Easing.quad),
          useNativeDriver: useNative,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.quad),
          useNativeDriver: useNative,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 5.5,
          tension: 65,
          useNativeDriver: useNative,
        }),
        Animated.timing(logoSpin, {
          toValue: 1,
          duration: 780,
          easing: Easing.out(Easing.back(1.25)),
          useNativeDriver: useNative,
        }),
        // Ripple 1
        Animated.sequence([
          Animated.timing(rippleOneOpacity, {
            toValue: 0.45,
            duration: 180,
            useNativeDriver: useNative,
          }),
          Animated.parallel([
            Animated.timing(rippleOneScale, {
              toValue: 2.1,
              duration: 850,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: useNative,
            }),
            Animated.timing(rippleOneOpacity, {
              toValue: 0,
              duration: 850,
              easing: Easing.out(Easing.quad),
              useNativeDriver: useNative,
            }),
          ]),
        ]),
        // Ripple 2 (staggered)
        Animated.sequence([
          Animated.delay(240),
          Animated.timing(rippleTwoOpacity, {
            toValue: 0.3,
            duration: 180,
            useNativeDriver: useNative,
          }),
          Animated.parallel([
            Animated.timing(rippleTwoScale, {
              toValue: 2.35,
              duration: 900,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: useNative,
            }),
            Animated.timing(rippleTwoOpacity, {
              toValue: 0,
              duration: 900,
              easing: Easing.out(Easing.quad),
              useNativeDriver: useNative,
            }),
          ]),
        ]),
        // Act 3: Subtitle rises smoothly as the logo finishes settling
        Animated.sequence([
          Animated.delay(420),
          Animated.parallel([
            Animated.timing(copyOpacity, {
              toValue: 1,
              duration: 420,
              easing: Easing.out(Easing.quad),
              useNativeDriver: useNative,
            }),
            Animated.timing(copyTranslateY, {
              toValue: 0,
              duration: 420,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: useNative,
            }),
          ]),
        ]),
      ]),

      // Hold cleanly so the user appreciates the finished emblem
      Animated.delay(450),

      // Act 4: Soft curtain lift & fade into the next screen
      Animated.parallel([
        Animated.timing(containerOpacity, {
          toValue: 0,
          duration: 380,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.timing(containerTranslateY, {
          toValue: -20,
          duration: 380,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]),
    ]);

    sequence.start(({ finished }) => {
      if (finished && !cancelled) {
        onFinish();
      }
    });

    return () => {
      cancelled = true;
      sequence.stop();
    };
  }, [
    containerOpacity,
    containerTranslateY,
    copyOpacity,
    copyTranslateY,
    logoOpacity,
    logoScale,
    logoSpin,
    onFinish,
    rippleOneOpacity,
    rippleOneScale,
    rippleTwoOpacity,
    rippleTwoScale,
    seedOpacity,
    seedScale,
    useNative,
  ]);

  const rotation = logoSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['-180deg', '0deg'],
  });

  return (
    <Animated.View
      style={[
        styles.overlay,
        {
          backgroundColor: lightColors.surfaceElevated,
          opacity: containerOpacity,
          transform: [{ translateY: containerTranslateY }],
        },
      ]}
    >
      <View style={styles.centerGroup}>
        <View style={styles.stage}>
          {/* Expanding emerald ripples */}
          <Animated.View
            style={[
              styles.ripple,
              {
                borderColor: lightColors.primary,
                opacity: rippleOneOpacity,
                transform: [{ scale: rippleOneScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.ripple,
              {
                borderColor: lightColors.brandMint,
                opacity: rippleTwoOpacity,
                transform: [{ scale: rippleTwoScale }],
              },
            ]}
          />

          {/* Opening emerald pulse seed */}
          <Animated.View
            style={[
              styles.seedDot,
              {
                backgroundColor: lightColors.primary,
                opacity: seedOpacity,
                transform: [{ scale: seedScale }],
              },
            ]}
          />

          {/* Circular logo clip — never a square box */}
          <Animated.View
            style={[
              styles.logoCircle,
              {
                backgroundColor: lightColors.surfaceElevated,
                borderRadius: radius.pill,
                opacity: logoOpacity,
                transform: [{ scale: logoScale }, { rotate: rotation }],
              },
            ]}
          >
            <Image source={RENEWLY_LOGO} style={styles.logoImage} resizeMode="contain" />
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.copyWrap,
            {
              opacity: copyOpacity,
              transform: [{ translateY: copyTranslateY }],
            },
          ]}
        >
          <Text style={[styles.subtitle, { color: lightColors.textSecondary }]}>
            Never miss a deadline
          </Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerGroup: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  stage: {
    width: 224,
    height: 196,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seedDot: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  ripple: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 2,
  },
  logoCircle: {
    width: 212,
    height: 212,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: 208,
    height: 208,
  },
  copyWrap: {
    marginTop: -12,
    alignItems: 'center',
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
