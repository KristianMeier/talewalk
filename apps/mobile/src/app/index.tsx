import { APP_NAME } from '@talewalk/shared';
import * as Application from 'expo-application';
import { StyleSheet, Text, View } from 'react-native';

export default function Start() {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>{APP_NAME}</Text>
      <Text testID="build">{`Build ${Application.nativeBuildVersion ?? '–'}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 34, fontWeight: '700' },
});
