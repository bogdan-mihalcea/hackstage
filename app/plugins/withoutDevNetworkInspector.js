// Turns off the dev-client network inspector on iOS.
// With it on, development builds forward every request header (including the
// HTTP Basic demo access and X-Fan-Key) to Metro over the local network.
// Release builds never include the inspector.
const { withPodfileProperties } = require('expo/config-plugins');

module.exports = function withoutDevNetworkInspector(config) {
  return withPodfileProperties(config, (config) => {
    config.modResults.EX_DEV_CLIENT_NETWORK_INSPECTOR = 'false';
    return config;
  });
};
