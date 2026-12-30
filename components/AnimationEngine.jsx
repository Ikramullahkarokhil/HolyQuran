import React, { memo, useCallback, useEffect, useMemo } from "react";
import { Pressable } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

export const Motion = Object.freeze({
  duration: Object.freeze({
    instant: 0,
    fast: 140,
    normal: 240,
    medium: 320,
    slow: 420,
  }),
  spring: Object.freeze({
    snappy: { damping: 18, stiffness: 320, mass: 0.6 },
    soft: { damping: 22, stiffness: 220, mass: 0.8 },
    gentle: { damping: 28, stiffness: 180, mass: 0.9 },
  }),
});

export const MotionReduce = ReduceMotion.System;

export const motionEntering = (type = "fadeUp", index = 0) => {
  const delay = Math.min(index * 45, 360);

  if (type === "fade") {
    return FadeIn.duration(Motion.duration.normal)
      .delay(delay)
      .reduceMotion(MotionReduce);
  }

  if (type === "fadeDown") {
    return FadeInDown.duration(Motion.duration.normal)
      .delay(delay)
      .reduceMotion(MotionReduce);
  }

  return FadeInUp.duration(Motion.duration.normal)
    .delay(delay)
    .reduceMotion(MotionReduce);
};

export const motionExiting = (type = "fade") => {
  if (type === "fade") {
    return FadeOut.duration(Motion.duration.fast).reduceMotion(MotionReduce);
  }

  return FadeOut.duration(Motion.duration.fast).reduceMotion(MotionReduce);
};

export const layoutMotion = () =>
  LinearTransition.duration(Motion.duration.normal).reduceMotion(MotionReduce);

export const usePressMotion = ({
  pressedScale = 0.97,
  pressedOpacity = 1,
  disabled = false,
} = {}) => {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const onPressIn = useCallback(() => {
    if (disabled || reduceMotion) return;
    // eslint-disable-next-line react-hooks/immutability
    scale.value = withSpring(pressedScale, Motion.spring.snappy);
    if (pressedOpacity !== 1) {
      // eslint-disable-next-line react-hooks/immutability
      opacity.value = withTiming(pressedOpacity, {
        duration: Motion.duration.fast,
      });
    }
  }, [disabled, opacity, pressedOpacity, pressedScale, reduceMotion, scale]);

  const onPressOut = useCallback(() => {
    if (disabled || reduceMotion) return;
    // eslint-disable-next-line react-hooks/immutability
    scale.value = withSpring(1, Motion.spring.snappy);
    if (pressedOpacity !== 1) {
      // eslint-disable-next-line react-hooks/immutability
      opacity.value = withTiming(1, { duration: Motion.duration.fast });
    }
  }, [disabled, opacity, pressedOpacity, reduceMotion, scale]);

  return { style, onPressIn, onPressOut };
};

export const useProgressMotion = (target, initial = target) => {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(initial ? 1 : 0);

  useEffect(() => {
    const next = target ? 1 : 0;
    progress.value = reduceMotion
      ? next
      : withSpring(next, Motion.spring.snappy);
  }, [progress, reduceMotion, target]);

  return progress;
};

export const useStaggerMotion = (count, active = true) =>
  useMemo(
    () =>
      active
        ? Array.from({ length: count }, (_, index) =>
            motionEntering("fadeUp", index),
          )
        : [],
    [active, count],
  );

const MotionPressable = Animated.createAnimatedComponent(Pressable);

export const AnimatedPressable = memo(
  ({
    children,
    style,
    pressedScale = 0.97,
    pressedOpacity = 1,
    disabled = false,
    ...pressableProps
  }) => {
    const pressMotion = usePressMotion({
      pressedScale,
      pressedOpacity,
      disabled,
    });

    const composedStyle = useMemo(
      () => [style, pressMotion.style],
      [pressMotion.style, style],
    );

    return (
      <MotionPressable
        style={composedStyle}
        disabled={disabled}
        onPressIn={(event) => {
          pressMotion.onPressIn();
          pressableProps.onPressIn?.(event);
        }}
        onPressOut={(event) => {
          pressMotion.onPressOut();
          pressableProps.onPressOut?.(event);
        }}
        {...pressableProps}
      >
        {children}
      </MotionPressable>
    );
  },
);

AnimatedPressable.displayName = "AnimatedPressable";

export const AnimatedScreen = memo(
  ({
    children,
    style,
    type = "fadeUp",
    index = 0,
  }) => (
    <Animated.View
      entering={motionEntering(type, index)}
      layout={layoutMotion()}
      style={style}
    >
      {children}
    </Animated.View>
  ),
);

AnimatedScreen.displayName = "AnimatedScreen";

export const AnimatedModalSheet = memo(
  ({ children, style, entering = "fadeUp" }) => (
    <Animated.View
      entering={motionEntering(entering, 0)}
      exiting={motionExiting("fade")}
      layout={layoutMotion()}
      style={style}
    >
      {children}
    </Animated.View>
  ),
);

AnimatedModalSheet.displayName = "AnimatedModalSheet";

