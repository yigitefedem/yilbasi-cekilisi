(function (global) {
  'use strict';

  const VERSION = 1;
  // App-specific mixing constants (keeps links opaque and prevents casual visual reading)
  const DOMAIN_KEY = 0x59494c42; // "YILB"
  const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const B64_LOOKUP = new Int16Array(128).fill(-1);
  for (let i = 0; i < B64_ALPHABET.length; i++) {
    B64_LOOKUP[B64_ALPHABET.charCodeAt(i)] = i;
  }

  function randomBytes(length) {
    const out = new Uint8Array(length);
    if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
      global.crypto.getRandomValues(out);
    } else {
      for (let i = 0; i < length; i++) {
        out[i] = Math.floor(Math.random() * 256);
      }
    }
    return out;
  }

  function fnv1a32(bytes, seed) {
    let hash = (seed === undefined ? 0x811c9dc5 : seed) >>> 0;
    for (let i = 0; i < bytes.length; i++) {
      hash ^= bytes[i];
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash >>> 0;
  }

  function createKeystreamGenerator(saltBytes) {
    let state = (
      ((saltBytes[0] << 24) |
        (saltBytes[1] << 16) |
        (saltBytes[2] << 8) |
        saltBytes[3]) ^
      DOMAIN_KEY
    ) >>> 0;

    if (state === 0) state = 0x9e3779b9;

    // SplitMix32 keystream generator
    return function nextByte() {
      state = (state + 0x9e3779b9) >>> 0;
      let z = state;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
      z = (z ^ (z >>> 16)) >>> 0;
      return (z >>> 24) & 0xff;
    };
  }

  function toBase64Url(bytes) {
    let out = '';
    const len = bytes.length;
    for (let i = 0; i < len; i += 3) {
      const b0 = bytes[i];
      const has1 = i + 1 < len;
      const has2 = i + 2 < len;
      const b1 = has1 ? bytes[i + 1] : 0;
      const b2 = has2 ? bytes[i + 2] : 0;

      out += B64_ALPHABET[b0 >> 2];
      out += B64_ALPHABET[((b0 & 3) << 4) | (b1 >> 4)];
      if (has1) out += B64_ALPHABET[((b1 & 15) << 2) | (b2 >> 6)];
      if (has2) out += B64_ALPHABET[b2 & 63];
    }
    return out;
  }

  function fromBase64Url(str) {
    if (typeof str !== 'string' || str.length === 0) {
      throw new Error('Geçersiz kod.');
    }
    const clean = str.trim().replace(/=+$/, '');
    const rem = clean.length % 4;
    if (rem === 1) {
      throw new Error('Eksik bağlantı kodu.');
    }

    const outLen = Math.floor((clean.length * 3) / 4);
    const out = new Uint8Array(outLen);
    let outIdx = 0;

    for (let i = 0; i < clean.length; i += 4) {
      const c0 = clean.charCodeAt(i);
      const c1 = clean.charCodeAt(i + 1);
      const c2 = i + 2 < clean.length ? clean.charCodeAt(i + 2) : -1;
      const c3 = i + 3 < clean.length ? clean.charCodeAt(i + 3) : -1;

      const v0 = c0 < 128 ? B64_LOOKUP[c0] : -1;
      const v1 = c1 < 128 ? B64_LOOKUP[c1] : -1;
      const v2 = c2 === -1 ? 0 : c2 < 128 ? B64_LOOKUP[c2] : -1;
      const v3 = c3 === -1 ? 0 : c3 < 128 ? B64_LOOKUP[c3] : -1;

      if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) {
        throw new Error('Bağlantıda tanınmayan karakterler var.');
      }

      out[outIdx++] = (v0 << 2) | (v1 >> 4);
      if (c2 !== -1 && outIdx < outLen) {
        out[outIdx++] = ((v1 & 15) << 4) | (v2 >> 2);
      }
      if (c3 !== -1 && outIdx < outLen) {
        out[outIdx++] = ((v2 & 3) << 6) | v3;
      }
    }

    return out;
  }

  function encodePayload(data) {
    if (!data || !data.giver || !data.receiver) {
      throw new Error('Çekiliş verisi eksik.');
    }

    const compact = {
      g: String(data.giver),
      r: String(data.receiver),
    };
    if (data.title && String(data.title).trim()) {
      compact.t = String(data.title).trim();
    }
    if (data.note && String(data.note).trim()) {
      compact.n = String(data.note).trim();
    }

    const encoder = new TextEncoder();
    const plainBytes = encoder.encode(JSON.stringify(compact));
    const salt = randomBytes(4);

    // Compute integrity tag over [version, salt, plaintext]
    const authInput = new Uint8Array(1 + 4 + plainBytes.length);
    authInput[0] = VERSION;
    authInput.set(salt, 1);
    authInput.set(plainBytes, 5);
    const checksum = fnv1a32(authInput, DOMAIN_KEY);

    const nextByte = createKeystreamGenerator(salt);
    const packet = new Uint8Array(1 + 4 + 4 + plainBytes.length);
    packet[0] = VERSION;
    packet.set(salt, 1);
    packet[5] = (checksum >>> 24) & 0xff;
    packet[6] = (checksum >>> 16) & 0xff;
    packet[7] = (checksum >>> 8) & 0xff;
    packet[8] = checksum & 0xff;

    for (let i = 0; i < plainBytes.length; i++) {
      packet[9 + i] = plainBytes[i] ^ nextByte();
    }

    return toBase64Url(packet);
  }

  function decodePayload(token) {
    const packet = fromBase64Url(token);
    if (packet.length < 10) {
      throw new Error('Bağlantı verisi eksik.');
    }

    const version = packet[0];
    if (version !== VERSION) {
      throw new Error('Desteklenmeyen bağlantı sürümü.');
    }

    const salt = packet.subarray(1, 5);
    const expectedChecksum = (
      ((packet[5] << 24) |
        (packet[6] << 16) |
        (packet[7] << 8) |
        packet[8]) >>>
      0
    );

    const cipherLen = packet.length - 9;
    const plainBytes = new Uint8Array(cipherLen);
    const nextByte = createKeystreamGenerator(salt);
    for (let i = 0; i < cipherLen; i++) {
      plainBytes[i] = packet[9 + i] ^ nextByte();
    }

    const authInput = new Uint8Array(1 + 4 + cipherLen);
    authInput[0] = version;
    authInput.set(salt, 1);
    authInput.set(plainBytes, 5);
    const actualChecksum = fnv1a32(authInput, DOMAIN_KEY);

    if (actualChecksum !== expectedChecksum) {
      throw new Error('Bağlantı bozulmuş veya eksik kopyalanmış görünüyor.');
    }

    const decoder = new TextDecoder('utf-8', { fatal: true });
    const parsed = JSON.parse(decoder.decode(plainBytes));
    if (!parsed || typeof parsed.g !== 'string' || typeof parsed.r !== 'string') {
      throw new Error('Bağlantı içeriği geçersiz.');
    }

    return {
      giver: parsed.g,
      receiver: parsed.r,
      title: typeof parsed.t === 'string' ? parsed.t : '',
      note: typeof parsed.n === 'string' ? parsed.n : '',
    };
  }

  const api = {
    encodePayload,
    decodePayload,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.KuraCrypto = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
