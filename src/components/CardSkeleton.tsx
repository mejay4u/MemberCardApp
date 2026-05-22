import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, Dimensions, ViewStyle, StyleProp } from 'react-native';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width - 40;
const CARD_HEIGHT = Math.round(CARD_WIDTH * (340 / 540));

interface BoneProps {
  style?: StyleProp<ViewStyle>;
  opacity: Animated.AnimatedInterpolation<number>;
}

const Bone: React.FC<BoneProps> = ({ style, opacity }) => (
  <Animated.View style={[styles.bone, { opacity }, style]} />
);

const CardSkeleton: React.FC = () => {
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    ).start();
  }, [shimmer]);

  const opacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.75],
  });

  return (
    <View style={styles.container}>
      {/* Member info banner skeleton */}
      <View style={styles.bannerSkeleton}>
        <View style={styles.bannerLeft}>
          <Bone opacity={opacity} style={styles.nameBone} />
          <Bone opacity={opacity} style={styles.idBone} />
        </View>
        <Bone opacity={opacity} style={styles.badgeBone} />
      </View>

      {/* Card body skeleton */}
      <View style={[styles.cardSkeleton, { width: CARD_WIDTH, height: CARD_HEIGHT }]}>
        <Bone opacity={opacity} style={styles.headerBone} />
        <Bone opacity={opacity} style={styles.accentBone} />
        <Bone opacity={opacity} style={styles.photoBone} />

        {/* Text line bones */}
        {([
          { width: '30%', top: '30%' },
          { width: '55%', top: '38%' },
          { width: '30%', top: '52%' },
          { width: '48%', top: '60%' },
          { width: '25%', top: '73%' },
          { width: '38%', top: '81%' },
        ] as ViewStyle[]).map((s, i) => (
          <Bone key={i} opacity={opacity} style={[styles.textBone, s]} />
        ))}

        <Bone opacity={opacity} style={styles.bottomBarBone} />
      </View>

      {/* Tab row skeleton */}
      <View style={styles.tabRowSkeleton}>
        <Bone opacity={opacity} style={styles.tabBone} />
        <Bone opacity={opacity} style={styles.tabBone} />
      </View>

      {/* Download button skeleton */}
      <Bone opacity={opacity} style={styles.downloadBtnBone} />
    </View>
  );
};

export default CardSkeleton;

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingHorizontal: 20 },

  bone: {
    backgroundColor: '#c5cae9',
    borderRadius: 6,
  },

  // Banner
  bannerSkeleton: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
  },
  bannerLeft: { gap: 8 },
  nameBone: { width: 140, height: 18 },
  idBone: { width: 100, height: 12 },
  badgeBone: { width: 80, height: 30, borderRadius: 8 },

  // Card
  cardSkeleton: {
    backgroundColor: '#3949ab',
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 16,
    position: 'relative',
  },
  headerBone: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '22%',
    backgroundColor: '#283593',
    borderRadius: 0,
  },
  accentBone: {
    position: 'absolute',
    top: '22%',
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#c6a700',
    borderRadius: 0,
  },
  photoBone: {
    position: 'absolute',
    right: '5%',
    top: '25%',
    width: '18%',
    height: '35%',
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  textBone: {
    position: 'absolute',
    left: '5%',
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  bottomBarBone: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '14%',
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: 0,
  },

  // Tabs
  tabRowSkeleton: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    backgroundColor: '#e8eaf6',
    padding: 4,
    borderRadius: 12,
    marginBottom: 16,
  },
  tabBone: { flex: 1, height: 44, borderRadius: 10 },

  // Download btn
  downloadBtnBone: { width: '100%', height: 52, borderRadius: 12 },
});
