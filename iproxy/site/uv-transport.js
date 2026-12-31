function asHeaders(headers) {
  if (headers instanceof Headers) return headers;
  if (Array.isArray(headers)) return new Headers(headers);
  if (headers && typeof headers === "object")
    return new Headers(Object.entries(headers));
  return new Headers();
}

function asHeaderRecord(headers) {
  const entries =
    headers instanceof Headers
      ? headers.entries()
      : Array.isArray(headers)
        ? headers
        : Object.entries(headers || {});
  const result = {};
  for (const [name, value] of entries) {
    const key = name.toLowerCase();
    if (result[key] === undefined) {
      result[key] = value;
    } else if (Array.isArray(result[key])) {
      result[key].push(value);
    } else {
      result[key] = [result[key], value];
    }
  }
  return result;
}

function isHttp2ProtocolReset(error) {
  const message =
    error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return /Http2[\s\S]*PROTOCOL_ERROR/i.test(message);
}

export default class UltravioletTransport {
  constructor(options) {
    this.transportName = options.name === "epoxy" ? "epoxy" : "libcurl";
    this.options = options;
    this.transport = null;
    this.activeTransportName = null;
    this.transportPromise = null;
    this.initialization = null;
  }

  get ready() {
    return (
      this.activeTransportName === this.transportName &&
      this.transport?.ready === true
    );
  }

  async useTransport() {
    if (this.activeTransportName === this.transportName && this.transport)
      return this.transport;
    if (!this.transportPromise) {
      const name = this.transportName;
      const modulePath =
        name === "epoxy" ? "/epoxy/index.mjs" : "/libcurl/index.mjs";
      const pending = import(modulePath)
        .then(({ default: Transport }) => {
          if (name !== this.transportName) return null;
          this.transport = new Transport(this.options);
          this.activeTransportName = name;
          return this.transport;
        })
        .finally(() => {
          if (this.transportPromise === pending) this.transportPromise = null;
        });
      this.transportPromise = pending;
    }
    return (await this.transportPromise) || this.useTransport();
  }

  async init() {
    const transport = await this.useTransport();
    if (transport.ready) return;
    if (this.initialization?.transport !== transport) {
      const promise = transport.init();
      this.initialization = { transport, promise };
    }
    try {
      await this.initialization.promise;
    } catch (error) {
      if (this.initialization?.transport === transport)
        this.initialization = null;
      throw error;
    }
  }

  async meta() {
    const transport = await this.useTransport();
    return transport.meta();
  }

  async request(remote, method, body, headers, signal) {
    const requestHeaders = asHeaders(headers);
    const transport = await this.useTransport();
    const requestTransportName = this.activeTransportName;
    let response;
    try {
      response = await transport.request(
        remote,
        method,
        body,
        requestHeaders,
        signal,
      );
    } catch (error) {
      if (requestTransportName !== "epoxy" || !isHttp2ProtocolReset(error))
        throw error;
      console.warn(
        "IProxy: Epoxy HTTP/2 protocol reset; retrying this request with libcurl.",
        error,
      );
      this.transportName = "libcurl";
      const fallback = await this.useTransport();
      await this.init();
      response = await fallback.request(
        remote,
        method,
        body,
        requestHeaders,
        signal,
      );
    }
    return {
      ...response,
      headers: asHeaderRecord(response.headers),
    };
  }

  connect(url, protocols, headers, onopen, onmessage, onclose, onerror) {
    return this.transport.connect(
      url,
      protocols,
      asHeaders(headers),
      onopen,
      onmessage,
      onclose,
      onerror,
    );
  }
}
