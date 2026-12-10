const { withAppBuildGradle } = require('@expo/config-plugins');

const RELEASE_SIGNING_BLOCK = `        release {
            if (project.hasProperty('DAYTWO_UPLOAD_STORE_FILE')) {
                storeFile file(DAYTWO_UPLOAD_STORE_FILE)
                storePassword DAYTWO_UPLOAD_STORE_PASSWORD
                keyAlias DAYTWO_UPLOAD_KEY_ALIAS
                keyPassword DAYTWO_UPLOAD_KEY_PASSWORD
            }
        }`;

const RELEASE_SIGNING_LINE =
  "signingConfig project.hasProperty('DAYTWO_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug";

function applyReleaseSigningToAppBuildGradle(contents) {
  let next = contents;

  if (!next.includes("project.hasProperty('DAYTWO_UPLOAD_STORE_FILE')")) {
    const signingConfigsDebugRegex = /(signingConfigs\s*\{\s*debug\s*\{[\s\S]*?\n\s*\})/;
    if (!signingConfigsDebugRegex.test(next)) {
      throw new Error('withAndroidReleaseSigning: could not locate signingConfigs.debug block');
    }
    next = next.replace(signingConfigsDebugRegex, `$1\n${RELEASE_SIGNING_BLOCK}`);
  }

  if (!next.includes(RELEASE_SIGNING_LINE)) {
    const releaseBlockRegex = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
    if (!releaseBlockRegex.test(next)) {
      throw new Error('withAndroidReleaseSigning: could not locate buildTypes.release signingConfig');
    }
    next = next.replace(releaseBlockRegex, `$1${RELEASE_SIGNING_LINE}`);
  }

  return next;
}

const withAndroidReleaseSigning = (config) =>
  withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') {
      throw new Error(
        `withAndroidReleaseSigning: unsupported build.gradle language "${mod.modResults.language}"`
      );
    }
    mod.modResults.contents = applyReleaseSigningToAppBuildGradle(mod.modResults.contents);
    return mod;
  });

withAndroidReleaseSigning.applyReleaseSigningToAppBuildGradle = applyReleaseSigningToAppBuildGradle;
module.exports = withAndroidReleaseSigning;
