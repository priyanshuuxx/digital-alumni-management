export const normalizeEmail = (value) => typeof value === 'string' ? value.trim().toLowerCase() : '';
export const validEmail = (email) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
export const validPassword = (value) => typeof value === 'string' && value.length >= 10 &&
  Buffer.byteLength(value, 'utf8') <= 72 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value);
export const passwordHint = 'Use at least 10 characters with uppercase, lowercase, and a number. Passwords may be up to 72 bytes.';
