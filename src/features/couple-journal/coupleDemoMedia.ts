// Production builds omit demo prototype photos via Metro static env elimination (~1.2MB saved).
export const coupleDemoMedia: Record<string, number> =
  process.env.EXPO_PUBLIC_APP_VARIANT === 'demo'
    ? {
        'sample-carousel': require('../../../assets/prototype/carousel.jpeg'),
        'sample-couple': require('../../../assets/prototype/couple-photo.jpeg'),
        'sample-evening': require('../../../assets/prototype/evening.jpeg'),
        'sample-climbing': require('../../../assets/prototype/climbing.jpeg'),
        'sample-palace': require('../../../assets/prototype/palace-night.jpeg'),
        'sample-night-walk': require('../../../assets/prototype/night-walk.jpeg'),
      }
    : {};
