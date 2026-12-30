import React from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
} from "react-native-reanimated";
import { useProgressMotion } from "./AnimationEngine";

const AnimatedSwitch = ({
  value,
  onChange,
  activeColor,
  inactiveColor,
  disabled = false,
  accessibilityLabel,
}) => {
  const progress = useProgressMotion(value);

  const trackStyle = useAnimatedStyle(
    () => ({
      backgroundColor:
        progress.value > 0.5 ? activeColor : inactiveColor,
    })
  );

  const thumbStyle = useAnimatedStyle(
    () => ({
      transform: [{ translateX: progress.value * 18 }],
    })
  );

  return (
    <Pressable
      onPress={() => !disabled && onChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
    >
      <Animated.View style={[styles.track, trackStyle]}>
        <Animated.View style={[styles.thumb, thumbStyle]} />
      </Animated.View>
    </Pressable>
  );
};

export default AnimatedSwitch;

const styles = StyleSheet.create({
  track: {
    width: 44,
    height: 26,
    borderRadius: 13,
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  thumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#fff",
  },
});
