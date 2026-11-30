import { APP_NAME } from '@talewalk/shared';
import * as Application from 'expo-application';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

export default function Start() {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const tap = Gesture.Tap().onEnd(() => {
    scale.value = withSpring(scale.value === 1 ? 1.2 : 1);
  });
  return (
    <GestureHandlerRootView style={styles.root}>
      <GestureDetector gesture={tap}>
        <Animated.View style={style}>
          <Text style={styles.title}>{APP_NAME}</Text>
        </Animated.View>
      </GestureDetector>
      <View>
        <Text testID="build">{`Build ${Application.nativeBuildVersion ?? '–'}`}</Text>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 34, fontWeight: '700' },
});
