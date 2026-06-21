import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence } from 'react-native-reanimated';

export default function SkeletonLoader() {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 800 }),
        withTiming(0.3, { duration: 800 })
      ),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
    };
  });

  return (
    <View style={styles.container}>
      {[1, 2, 3].map((key) => (
        <Animated.View key={key} style={[styles.card, animatedStyle]}>
          <View style={styles.header}>
            <View style={styles.avatar} />
            <View style={styles.headerText}>
              <View style={styles.nameLine} />
              <View style={styles.timeLine} />
            </View>
          </View>
          <View style={styles.contentLine1} />
          <View style={styles.contentLine2} />
          <View style={styles.footer}>
            <View style={styles.footerItem} />
            <View style={styles.footerItem} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e5e7eb',
    marginRight: 12,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  nameLine: {
    width: '40%',
    height: 12,
    backgroundColor: '#e5e7eb',
    borderRadius: 6,
  },
  timeLine: {
    width: '20%',
    height: 10,
    backgroundColor: '#e5e7eb',
    borderRadius: 5,
  },
  contentLine1: {
    width: '100%',
    height: 14,
    backgroundColor: '#e5e7eb',
    borderRadius: 7,
    marginBottom: 8,
  },
  contentLine2: {
    width: '70%',
    height: 14,
    backgroundColor: '#e5e7eb',
    borderRadius: 7,
    marginBottom: 16,
  },
  footer: {
    flexDirection: 'row',
    gap: 16,
  },
  footerItem: {
    width: 40,
    height: 12,
    backgroundColor: '#e5e7eb',
    borderRadius: 6,
  }
});
