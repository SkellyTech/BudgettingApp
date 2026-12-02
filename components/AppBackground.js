import React from 'react';
import { View, StyleSheet } from 'react-native';

export default function AppBackground({ children }) {
  return (
    <View style={styles.container}>
      <View pointerEvents="none" style={[styles.orb, styles.violetOrb]} />
      <View pointerEvents="none" style={[styles.orb, styles.blueOrb]} />
      <View pointerEvents="none" style={[styles.orb, styles.tealOrb]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#0b1020',
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  violetOrb: {
    width: 420,
    height: 420,
    top: -190,
    right: -150,
    backgroundColor: '#7c3aed',
    opacity: 0.34,
  },
  blueOrb: {
    width: 390,
    height: 390,
    bottom: -190,
    left: -150,
    backgroundColor: '#2563eb',
    opacity: 0.3,
  },
  tealOrb: {
    width: 260,
    height: 260,
    top: '38%',
    right: -175,
    backgroundColor: '#0f766e',
    opacity: 0.28,
  },
});
