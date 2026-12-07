'use strict';
/* JavaScriptCore has no URL class. The shared engine only reads protocol,
 * hostname, pathname, and searchParams.get(), so this stand-in provides
 * those, parsed by Foundation's URLComponents (NativeParseURL in Swift).
 * A string that does not parse throws, like the browser's URL. */
(function (root) {
  if (typeof root.URL === 'function') return;
  function URLShim(input) {
    const parts = root.NativeParseURL(String(input));
    if (!parts) throw new TypeError('Invalid URL: ' + input);
    this.href = String(input);
    this.protocol = parts.scheme + ':';
    this.hostname = parts.host;
    this.pathname = parts.path || '/';
    const query = parts.query || {};
    this.searchParams = { get: name => (Object.prototype.hasOwnProperty.call(query, name) ? query[name] : null) };
  }
  root.URL = URLShim;
})(globalThis);
