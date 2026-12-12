// Turns off the dev-client network inspector on iOS and removes the unused
// microphone usage prompt from the generated Info.plist.
// With it on, development builds forward every request header (including the
// HTTP Basic demo access and X-Fan-Key) to Metro over the local network.
// Release builds never include the inspector.
const { withInfoPlist, withPodfileProperties } = require('expo/config-plugins');

module.exports = function withoutDevNetworkInspector(config) {
  config = withPodfileProperties(config, (config) => {
    config.modResults.EX_DEV_CLIENT_NETWORK_INSPECTOR = 'false';
    return config;
  });
  return withInfoPlist(config, (config) => {
    delete config.modResults.NSMicrophoneUsageDescription;
    return config;
  });
};
