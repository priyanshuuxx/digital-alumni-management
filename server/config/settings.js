import 'dotenv/config';

const production = process.env.NODE_ENV === 'production';

export const apiPort = Number(process.env.PORT || 5051);
export const clientPort = Number(process.env.CLIENT_PORT || 5174);
export const clientOrigin = process.env.CLIENT_ORIGIN || `http://localhost:${clientPort}`;
export const secureCookies = production;
export const jwtSecret = process.env.JWT_SECRET || 'local-development-only-change-me';

export function validateProductionSettings() {
  if (!production) return;
  if (!process.env.JWT_SECRET || Buffer.byteLength(jwtSecret) < 32 || jwtSecret.startsWith('replace-')) {
    throw new Error('Set JWT_SECRET to a random secret of at least 32 bytes.');
  }
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  if (!process.env.CLIENT_ORIGIN || new URL(clientOrigin).origin !== clientOrigin || !clientOrigin.startsWith('https://')) {
    throw new Error('Set CLIENT_ORIGIN to the exact HTTPS frontend origin.');
  }
}
