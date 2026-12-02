export function localMongo(uri) {
  const url = new URL(uri);
  if (url.protocol !== 'mongodb:' || !['localhost','127.0.0.1','[::1]'].includes(url.hostname)) {
    throw new Error('Configure a local MongoDB instance for this project.');
  }
  // Prevent replica-set discovery from connecting to other hosts.
  url.searchParams.set('directConnection','true');
  return url.toString();
}
