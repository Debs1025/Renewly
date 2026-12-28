import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cardShadow } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

interface IntroSplashPageProps {
  onComplete: () => void;
}

interface IntroSlide {
  key: 'stop_charge' | 'keep_alive';
  titleLead: string;
  titleAccent: string;
  description: string;
}

const SLIDES: readonly IntroSlide[] = [
  {
    key: 'stop_charge',
    titleLead: 'Know before\nit ',
    titleAccent: 'charges.',
    description:
      'Keep auto-renew subscriptions and free trials in one calm timeline — no bank logins required.',
  },
  {
    key: 'keep_alive',
    titleLead: 'Top up before\nit ',
    titleAccent: 'expires.',
    description:
      'Track prepaid promos, regular load validity, and SIM inactivity deadlines so you never lose your number.',
  },
];

/**
 * Minimal, original geometric visual for each slide — white & emerald balanced,
 * with a single focal motif and zero icon clutter or mock user data.
 */
function SlideVisual({ slideKey }: { slideKey: IntroSlide['key'] }) {
  const { colors, isDark, radius } = useTheme();
  const floatAnim = useRef(new Animated.Value(0)).current;
  const useNative = Platform.OS !== 'web';

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 2000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [floatAnim, useNative]);

  const translateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -6],
  });

  if (slideKey === 'stop_charge') {
    // Minimal stacked calendar/timeline card with one emerald guard dot
    return (
      <Animated.View style={[styles.visualWrap, { transform: [{ translateY }] }]}>
        <View
          style={[
            styles.backPlate,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              borderRadius: radius.xl,
            },
          ]}
        />
        <View
          style={[
            styles.frontCard,
            cardShadow(colors.shadowColor, isDark),
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              borderRadius: radius.xl,
            },
          ]}
        >
          <View style={styles.cardTopRow}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="notifications-outline" size={22} color={colors.primary} />
            </View>
            <View style={[styles.statusDot, { backgroundColor: colors.primary }]} />
          </View>

          <View style={styles.abstractLines}>
            <View style={[styles.linePrimary, { backgroundColor: colors.textPrimary }]} />
            <View style={[styles.lineSecondary, { backgroundColor: colors.borderStrong }]} />
          </View>

          <View style={[styles.timelineTrack, { backgroundColor: colors.background }]}>
            <View style={[styles.timelineFill, { backgroundColor: colors.primary }]} />
          </View>
        </View>
      </Animated.View>
    );
  }

  // Minimal SIM-card silhouette with subtle notched corner & chip geometry
  return (
    <Animated.View style={[styles.visualWrap, { transform: [{ translateY }] }]}>
      <View
        style={[
          styles.simBody,
          cardShadow(colors.shadowColor, isDark),
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.borderStrong,
            borderRadius: radius.xl,
          },
        ]}
      >
        {/* Subtle emerald header band */}
        <View style={[styles.simHeaderBand, { backgroundColor: colors.primary }]} />

        {/* Classic minimal SIM contact chip */}
        <View
          style={[
            styles.simChip,
            {
              backgroundColor: colors.background,
              borderColor: colors.primary,
              borderRadius: radius.sm,
            },
          ]}
        >
          <View style={[styles.simChipDividerH, { backgroundColor: colors.borderStrong }]} />
          <View style={[styles.simChipDividerV, { backgroundColor: colors.borderStrong }]} />
        </View>

        <View style={styles.simFooterBars}>
          <View style={[styles.simBarWide, { backgroundColor: colors.border }]} />
          <View style={[styles.simBarShort, { backgroundColor: colors.primary }]} />
        </View>
      </View>
    </Animated.View>
  );
}

export function IntroSplashPage({ onComplete }: IntroSplashPageProps) {
  const { colors, spacing, radius, fontSize } = useTheme();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleContainerLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== pageWidth) {
      setPageWidth(nextWidth);
    }
  };

  const handleMomentumScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (pageWidth <= 0) {
      return;
    }
    const index = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
    setActiveIndex(Math.max(0, Math.min(SLIDES.length - 1, index)));
  };

  const handleNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      const nextIndex = activeIndex + 1;
      setActiveIndex(nextIndex);
      scrollRef.current?.scrollTo({ x: nextIndex * pageWidth, animated: true });
      return;
    }
    onComplete();
  };

  const isLastSlide = activeIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surfaceElevated }]}>
      <View style={styles.pagerArea} onLayout={handleContainerLayout}>
        {pageWidth > 0 ? (
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            bounces={false}
            onMomentumScrollEnd={handleMomentumScrollEnd}
            scrollEventThrottle={16}
          >
            {SLIDES.map((slide) => (
              <View
                key={slide.key}
                style={[styles.slide, { width: pageWidth, paddingHorizontal: spacing.xxl }]}
              >
                <View style={styles.visualContainer}>
                  <SlideVisual slideKey={slide.key} />
                </View>

                <View style={styles.copyContainer}>
                  <Text style={[styles.title, { color: colors.textPrimary }]}>
                    {slide.titleLead}
                    <Text style={{ color: colors.primary }}>{slide.titleAccent}</Text>
                  </Text>

                  <Text
                    style={[
                      styles.description,
                      { color: colors.textSecondary, fontSize: fontSize.md, marginTop: spacing.md },
                    ]}
                  >
                    {slide.description}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>

      {/* Clean footer: Skip (bottom-left) · Dots (center) · Next (bottom-right) */}
      <View
        style={[
          styles.footer,
          {
            paddingHorizontal: spacing.xxl,
            paddingBottom: spacing.xxl,
            paddingTop: spacing.md,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Skip intro"
          onPress={onComplete}
          style={({ pressed }) => [styles.skipBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.skipText, { color: colors.textMuted, fontSize: fontSize.md }]}>
            Skip
          </Text>
        </Pressable>

        <View style={styles.dotsRow}>
          {SLIDES.map((slide, index) => {
            const isActive = index === activeIndex;
            return (
              <View
                key={slide.key}
                style={[
                  styles.dot,
                  {
                    width: isActive ? 22 : 7,
                    backgroundColor: isActive ? colors.primary : colors.borderStrong,
                    borderRadius: radius.pill,
                  },
                ]}
              />
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isLastSlide ? 'Get started' : 'Next page'}
          onPress={handleNext}
          style={({ pressed }) => [
            styles.nextBtn,
            {
              backgroundColor: pressed ? colors.primaryPressed : colors.primary,
              borderRadius: radius.pill,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            },
          ]}
        >
          <Text style={[styles.nextText, { color: colors.textInverse, fontSize: fontSize.md }]}>
            {isLastSlide ? 'Start' : 'Next'}
          </Text>
          <Ionicons
            name={isLastSlide ? 'checkmark' : 'arrow-forward'}
            size={17}
            color={colors.textInverse}
          />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  pagerArea: {
    flex: 1,
  },
  slide: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 40,
    paddingBottom: 24,
  },
  visualContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  visualWrap: {
    width: 220,
    height: 190,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlate: {
    position: 'absolute',
    width: 186,
    height: 136,
    borderWidth: 1,
    transform: [{ rotate: '-6deg' }, { translateY: -8 }],
  },
  frontCard: {
    width: 196,
    height: 142,
    borderWidth: 1,
    padding: 18,
    justifyContent: 'space-between',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  abstractLines: {
    gap: 8,
  },
  linePrimary: {
    width: '68%',
    height: 8,
    borderRadius: 4,
    opacity: 0.85,
  },
  lineSecondary: {
    width: '44%',
    height: 6,
    borderRadius: 3,
  },
  timelineTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  timelineFill: {
    width: '62%',
    height: '100%',
    borderRadius: 3,
  },
  simBody: {
    width: 152,
    height: 188,
    borderWidth: 1.5,
    overflow: 'hidden',
    paddingBottom: 18,
    justifyContent: 'space-between',
  },
  simHeaderBand: {
    width: '100%',
    height: 18,
  },
  simChip: {
    alignSelf: 'center',
    width: 72,
    height: 54,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simChipDividerH: {
    position: 'absolute',
    width: '100%',
    height: 1.5,
  },
  simChipDividerV: {
    position: 'absolute',
    height: '100%',
    width: 1.5,
  },
  simFooterBars: {
    paddingHorizontal: 20,
    gap: 7,
  },
  simBarWide: {
    width: '100%',
    height: 6,
    borderRadius: 3,
  },
  simBarShort: {
    width: '45%',
    height: 6,
    borderRadius: 3,
  },
  copyContainer: {
    paddingBottom: 12,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    lineHeight: 38,
    letterSpacing: -0.7,
  },
  description: {
    lineHeight: 23,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skipBtn: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    minWidth: 64,
  },
  skipText: {
    fontWeight: '600',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dot: {
    height: 7,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 22,
    paddingVertical: 12,
    minWidth: 102,
  },
  nextText: {
    fontWeight: '700',
  },
});
