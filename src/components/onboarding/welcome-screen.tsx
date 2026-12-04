import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ScrollView,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { CLAMPED_SPRING } from "@/lib/motion";

import {
  isLastWelcomeSlide,
  WELCOME_SLIDES,
  welcomeDotsLabel,
  welcomeNextLabel,
  welcomeSlideAt,
} from "./labels";

const COUNT = WELCOME_SLIDES.length;

/**
 * Each slide's preview panel, in slide order: the canvas's brand-soft panel with its piece of
 * a real screen, exported at 4× (light theme; the app may ship light-only).
 */
const PANELS: readonly number[] = [
  require("@/assets/images/welcome/slide-1.png"),
  require("@/assets/images/welcome/slide-2.png"),
  require("@/assets/images/welcome/slide-3.png"),
  require("@/assets/images/welcome/slide-4.png"),
  require("@/assets/images/welcome/slide-5.png"),
];

/** The panel's shape on the canvas (342 × 372); it scales with the page's width. */
const PANEL_ASPECT = 342 / 372;

/**
 * First launch, before the first-cycle picker: five slides showing what the app does. Swipe
 * between them or tap Next; Skip (slides 1–4) and Get started (the last) open the first-cycle
 * screen. Only reachable while no cycle exists, so it never shows again once one does.
 *
 * Layout follows the canvas Welcome boards: Skip top-right, the preview panel (an image), the
 * title and body, then the dots and the main button pinned at the bottom. The panel and copy
 * page with the swipe; Skip, the dots and the button stay put.
 */
export function WelcomeScreen() {
  const { top, bottom } = useSafeAreaInsets();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const [index, setIndex] = useState(0);
  /** Slides whose preview has played its entrance (a slide's first settle). */
  const [shown, setShown] = useState<ReadonlySet<number>>(() => new Set([0]));
  const last = isLastWelcomeSlide(index, COUNT);

  const settle = (slide: number) => {
    setIndex(slide);
    setShown((s) => (s.has(slide) ? s : new Set(s).add(slide)));
  };

  /**
   * The slide a Next tap is scrolling to. Until the scroll gets there, its events still round
   * to the old slide; they'd pull the dots back mid-spring, so they're ignored.
   */
  const scrollingTo = useRef<number | null>(null);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const at = welcomeSlideAt(e.nativeEvent.contentOffset.x, pageWidth, COUNT);
    if (scrollingTo.current !== null) {
      if (at !== scrollingTo.current) return;
      scrollingTo.current = null;
    }
    // Mid-swipe the dots follow the nearer slide.
    setIndex(at);
  };

  const onSettle = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    settle(welcomeSlideAt(e.nativeEvent.contentOffset.x, pageWidth, COUNT));

  const openFirstCycle = () => router.push("/first-cycle");

  const next = () => {
    if (last) {
      openFirstCycle();
      return;
    }
    const slide = index + 1;
    scrollingTo.current = slide;
    pager.current?.scrollTo({ x: slide * pageWidth, animated: true });
    settle(slide);
  };

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: top, paddingBottom: bottom + 24 }}
    >
      <View className="h-[52px] flex-row items-center justify-end px-6">
        {last ? null : (
          <Button
            variant="ghost"
            className="h-auto min-h-11 px-1"
            labelClassName="text-[15px] font-extrabold"
            onPress={openFirstCycle}
          >
            Skip
          </Button>
        )}
      </View>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        // A drag takes over from a Next scroll still running.
        onScrollBeginDrag={() => (scrollingTo.current = null)}
        onMomentumScrollEnd={onSettle}
        onLayout={(e: LayoutChangeEvent) =>
          setPageWidth(e.nativeEvent.layout.width)
        }
        className="flex-1"
      >
        {WELCOME_SLIDES.map((slide, i) => (
          <WelcomeSlide
            key={slide.title}
            width={pageWidth}
            title={slide.title}
            body={slide.body}
            panel={PANELS[i]}
            shown={shown.has(i)}
            current={i === index}
          />
        ))}
      </ScrollView>

      <View className="px-6">
        <WelcomeDots index={index} count={COUNT} />
        <Button size="xl" labelClassName="text-[17px]" onPress={next}>
          {welcomeNextLabel(index, COUNT)}
        </Button>
      </View>
    </View>
  );
}

/** How far a preview rises as it fades in, and how long that takes. */
const PREVIEW_RISE = 16;
const PREVIEW_ENTER_MS = 320;

/**
 * One page: the preview panel, then the title and body. The panel fades in and rises the
 * first time its slide settles.
 */
function WelcomeSlide({
  width,
  title,
  body,
  panel,
  shown,
  current,
}: {
  width: number;
  title: string;
  body: string;
  /** The panel image (`require`d asset). */
  panel: number;
  shown: boolean;
  current: boolean;
}) {
  const progress = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    if (shown) {
      progress.set(
        withTiming(1, {
          duration: PREVIEW_ENTER_MS,
          reduceMotion: ReduceMotion.System,
        }),
      );
    }
  }, [shown, progress]);
  const enter = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * PREVIEW_RISE }],
  }));

  return (
    <View
      style={{ width }}
      className="px-6"
      // Off-screen slides stay out of the screen reader's way.
      importantForAccessibility={current ? "auto" : "no-hide-descendants"}
      accessibilityElementsHidden={!current}
    >
      <Animated.View
        className="mt-2"
        style={[{ aspectRatio: PANEL_ASPECT }, enter]}
      >
        {/* Decoration: the title and body say what it shows. */}
        <Image
          source={panel}
          style={{ flex: 1 }}
          contentFit="contain"
          accessible={false}
        />
      </Animated.View>
      <View className="mt-7 gap-2.5">
        <Text
          role="heading"
          className="text-[30px] leading-[35px] font-extrabold tracking-[-0.8px]"
        >
          {title}
        </Text>
        <Text className="text-[15px] leading-[22px] text-muted-foreground">
          {body}
        </Text>
      </View>
    </View>
  );
}

/** Dot sizes and gap (canvas: 8 px dots, the current one a 24 px pill, 8 apart). */
const DOT = 8;
const DOT_ACTIVE = 24;
const DOT_GAP = 8;

/**
 * Grey dots, one per slide, with a yellow pill that springs (clamped, no overshoot) to the
 * current one. The current slot widens under the pill as it arrives.
 */
function WelcomeDots({ index, count }: { index: number; count: number }) {
  const position = useSharedValue(index);
  useEffect(() => {
    position.set(withSpring(index, CLAMPED_SPRING));
  }, [index, position]);

  const pill = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * (DOT + DOT_GAP) }],
  }));

  return (
    <View
      accessible
      accessibilityLabel={welcomeDotsLabel(index, count)}
      className="mb-5 flex-row items-center justify-center"
    >
      <View className="flex-row items-center" style={{ gap: DOT_GAP }}>
        {Array.from({ length: count }, (_, i) => (
          <Dot key={i} slot={i} position={position} />
        ))}
        <Animated.View
          pointerEvents="none"
          className="absolute top-0 left-0 h-2 rounded-full border-[1.5px] border-ink bg-primary"
          style={[{ width: DOT_ACTIVE }, pill]}
        />
      </View>
    </View>
  );
}

/** A grey dot that widens to the pill's width while the pill sits on it. */
function Dot({
  slot,
  position,
}: {
  slot: number;
  position: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs(position.get() - slot));
    return { width: DOT + (DOT_ACTIVE - DOT) * near };
  });
  return (
    <Animated.View className="h-2 rounded-full bg-track-strong" style={style} />
  );
}
