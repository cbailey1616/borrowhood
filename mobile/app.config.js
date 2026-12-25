const fs = require('fs');
const path = require('path');

// EAS supplies the Firebase file on the builder. Keep the file out of Git.
module.exports = ({ config }) => {
  const android = { ...config.android };
  const local = path.join(__dirname, 'google-services.json');
  const services = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(local) ? local : null);
  if (services) android.googleServicesFile = services;
  if (process.env.EAS_BUILD_PLATFORM === 'android' && process.env.EAS_BUILD_PROFILE === 'android-store') {
    if (!services || !fs.existsSync(services)) throw new Error('Missing Firebase file for Android store build');
    const firebase = JSON.parse(fs.readFileSync(services, 'utf8'));
    if (!firebase.project_info?.project_number ||
        !firebase.client?.some(client => client.client_info?.android_client_info?.package_name === android.package)) {
      throw new Error('Firebase file does not match the Android app');
    }
  }
  return { ...config, android };
};
