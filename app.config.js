const withAndroidReleaseSigning = require('./plugins/withAndroidReleaseSigning');

function computeAndroidVersionCode(version, override) {
  if (override !== undefined && override !== '') {
    const parsed = Number(override);
    if (Number.isInteger(parsed) && parsed > 0) {
      return parsed;
    }
    throw new Error(`Invalid ANDROID_VERSION_CODE: "${override}"`);
  }

  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(String(version || '1.0.0'));
  if (!match) return 1;

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  return major * 1_000_000 + minor * 1_000 + patch;
}

const appConfig = ({ config }) => {
  const versionCode = computeAndroidVersionCode(config.version, process.env.ANDROID_VERSION_CODE);
  const existingPlugins = Array.isArray(config.plugins) ? config.plugins : [];
  const plugins = existingPlugins.includes(withAndroidReleaseSigning)
    ? existingPlugins
    : [...existingPlugins, withAndroidReleaseSigning];

  const baseConfig = {
    ...config,
    android: {
      ...config.android,
      versionCode,
    },
    plugins,
  };

  if (process.env.EXPO_PUBLIC_APP_VARIANT !== 'demo') {
    return baseConfig;
  }

  const identifier = 'app.daytwo.mobile.demo';
  return {
    ...baseConfig,
    name: `${config.name} 데모`,
    scheme: 'daytwo-demo',
    android: { ...baseConfig.android, package: identifier },
    ios: { ...baseConfig.ios, bundleIdentifier: identifier },
  };
};

appConfig.computeAndroidVersionCode = computeAndroidVersionCode;
module.exports = appConfig;
