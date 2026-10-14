import Constants from 'expo-constants';

// Set your live hosted production backend domain here (e.g. 'aaskitt-backend.onrender.com' or 'api.aaskitt.com')
const PRODUCTION_HOST = 'backend.aaskitt.com'; 

export const APP_VERSION = '1.1.25';
export const APP_VERSION_CODE = 125;

const getHostAddress = () => {
  // If compiled in production mode (standalone APK), use the live hosted production domain!
  if (!__DEV__) {
    return PRODUCTION_HOST;
  }

  // Otherwise in development, resolve to local Metro developer PC IP dynamically
  const hostUri = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoGo?.developer?.tool;
  if (hostUri) {
    const host = hostUri.split(':').shift();
    if (host) return host;
  }
  return 'localhost';
};

const host = getHostAddress();

// Production domains use secure protocols (HTTPS & WSS), local IPs use HTTP
const isSecure = host !== 'localhost' && !host.match(/^[0-9.]+$/);

export const API_URL = isSecure 
  ? `https://${host}/api` 
  : `http://${host}:5000/api`;

export const SOCKET_URL = isSecure 
  ? `https://${host}` 
  : `http://${host}:5000`;

