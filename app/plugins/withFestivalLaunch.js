const fs = require('node:fs');
const path = require('node:path');
const { IOSConfig, withFinalizedMod, withInfoPlist, withXcodeProject } = require('expo/config-plugins');

// Keep Expo's generated splash as the source. iOS can reuse the old purple
// launch snapshot across upgrades when the storyboard and asset names match.
const name = 'SeedFestival';
module.exports = function withFestivalLaunch(config) {
  config = withInfoPlist(config, (mod) => {
    mod.modResults.UILaunchStoryboardName = name;
    return mod;
  });
  config = withXcodeProject(config, (mod) => {
    const { projectName: groupName } = mod.modRequest;
    const project = mod.modResults;
    const filepath = path.join(groupName, name + '.storyboard');
    if (!project.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addResourceFileToGroup({ project, groupName, filepath, isBuildFile: true });
      const ref = project.hasFile(filepath);
      ref.lastKnownFileType = 'file.storyboard';
      delete ref.explicitFileType;
      delete ref.includeInIndex;
      delete ref.fileEncoding;
    }
    return mod;
  });
  return withFinalizedMod(config, ['ios', (mod) => {
    const root = path.join(mod.modRequest.platformProjectRoot, mod.modRequest.projectName);
    const assets = path.join(root, 'Images.xcassets');
    let xml = fs.readFileSync(path.join(root, 'SplashScreen.storyboard'), 'utf8');
    for (const [source, target] of [
      ['SplashScreenLogo.imageset', 'FestivalLogo.imageset'],
      ['SplashScreenBackground.colorset', 'FestivalNight.colorset'],
    ]) {
      fs.cpSync(path.join(assets, source), path.join(assets, target), { recursive: true });
      xml = xml.replaceAll(path.parse(source).name, path.parse(target).name);
    }
    fs.writeFileSync(path.join(root, name + '.storyboard'), xml);
    return mod;
  }]);
};
