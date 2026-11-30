import { Canvas, Circle } from '@shopify/react-native-skia';
import { APP_NAME } from '@talewalk/shared';
import * as Application from 'expo-application';
import { StyleSheet, Text, View } from 'react-native';
import { useEffect } from 'react';
import { widgetSink } from '@/widgets/sink';
import { emptyWidgetProps } from '@/widgets/widget-data';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { FadeIn } from 'react-native-reanimated';

export default function Start() {
  useEffect(() => {
    widgetSink.snapshot(emptyWidgetProps({ title: 'Talewalk', empty: 'Talewalk' }));
  }, []);
  return (
    <GestureHandlerRootView style={styles.root}>
      <Canvas style={styles.canvas}>
        <Circle cx={60} cy={60} r={50} color="#2c5f63" />
      </Canvas>
      <Animated.View entering={FadeIn}>
        <Text style={styles.title}>{APP_NAME}</Text>
      </Animated.View>
      <View>
        <Text testID="build">{`Build ${Application.nativeBuildVersion ?? '–'}`}</Text>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  canvas: { width: 120, height: 120 },
  title: { fontSize: 34, fontWeight: '700' },
});
