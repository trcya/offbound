const crypto = require('node:crypto');
const zlib = require('node:zlib');

// 5x7 bitmap font for digits 0-9
const DIGIT_FONT = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const lengthBuf = Buffer.alloc(4);
  lengthBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lengthBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function setPixel(rgba, width, height, x, y, r, g, b, a = 255) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= width || iy >= height) return;
  const idx = (iy * width + ix) * 4;
  rgba[idx] = r;
  rgba[idx + 1] = g;
  rgba[idx + 2] = b;
  rgba[idx + 3] = a;
}

function drawLine(rgba, width, height, x0, y0, x1, y1, color, thickness = 1) {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const steps = Math.max(dx, dy, 1);
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    for (let ox = -thickness; ox <= thickness; ox += 1) {
      for (let oy = -thickness; oy <= thickness; oy += 1) {
        setPixel(rgba, width, height, px + ox, py + oy, color[0], color[1], color[2], 255);
      }
    }
  }
}

/**
 * Generates a 5-random-digit PNG captcha image with zero native dependencies.
 */
function renderCaptchaPng(code) {
  const width = 340;
  const height = 110;
  const rgba = Buffer.alloc(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const ratioX = x / width;
      const ratioY = y / height;
      rgba[idx] = Math.round(24 + ratioX * 18);
      rgba[idx + 1] = Math.round(27 + ratioY * 16);
      rgba[idx + 2] = Math.round(46 + ratioX * 28);
      rgba[idx + 3] = 255;
    }
  }

  for (let i = 0; i < 7; i += 1) {
    const lineColor = [
      crypto.randomInt(70, 140),
      crypto.randomInt(85, 160),
      crypto.randomInt(130, 220),
    ];
    drawLine(
      rgba,
      width,
      height,
      crypto.randomInt(0, width),
      crypto.randomInt(0, height),
      crypto.randomInt(0, width),
      crypto.randomInt(0, height),
      lineColor,
      0
    );
  }

  const palette = [
    [114, 137, 218],
    [87, 242, 135],
    [254, 231, 92],
    [235, 69, 158],
    [0, 212, 255],
  ];

  const scale = 8;
  const digitWidth = 5 * scale;
  const spacing = 18;
  const totalWidth = code.length * digitWidth + (code.length - 1) * spacing;
  const startX = Math.floor((width - totalWidth) / 2);

  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const glyph = DIGIT_FONT[ch];
    const color = palette[crypto.randomInt(0, palette.length)];
    const offsetX = startX + i * (digitWidth + spacing) + crypto.randomInt(-3, 4);
    const offsetY = Math.floor((height - 7 * scale) / 2) + crypto.randomInt(-10, 11);
    const skew = crypto.randomInt(-3, 4) * 0.14;

    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        if (glyph[row][col] !== '1') continue;
        const baseX = offsetX + col * scale + Math.round((row - 3) * skew * scale);
        const baseY = offsetY + row * scale;

        for (let sy = 0; sy < scale; sy += 1) {
          for (let sx = 0; sx < scale; sx += 1) {
            setPixel(rgba, width, height, baseX + sx + 2, baseY + sy + 2, 12, 14, 24);
            setPixel(rgba, width, height, baseX + sx, baseY + sy, color[0], color[1], color[2]);
          }
        }
      }
    }
  }

  for (let i = 0; i < 160; i += 1) {
    const x = crypto.randomInt(0, width);
    const y = crypto.randomInt(0, height);
    setPixel(
      rgba,
      width,
      height,
      x,
      y,
      crypto.randomInt(150, 255),
      crypto.randomInt(150, 255),
      crypto.randomInt(180, 255)
    );
  }

  return encodePng(width, height, rgba);
}

class CaptchaManager {
  constructor() {
    this.sessions = new Map();
    this.ttlMs = 2 * 60 * 1000;
    this.maxAttempts = 3;
  }

  _key(guildId, userId) {
    return `${guildId}:${userId}`;
  }

  generateNumericCode(length = 5) {
    let code = '';
    for (let i = 0; i < length; i += 1) {
      code += crypto.randomInt(0, 10).toString();
    }
    return code;
  }

  createSession(guildId, userId) {
    this.cleanup();
    const code = this.generateNumericCode(5);
    const expiresAt = Date.now() + this.ttlMs;
    const session = {
      code,
      attemptsLeft: this.maxAttempts,
      expiresAt,
    };
    this.sessions.set(this._key(guildId, userId), session);
    const imageBuffer = renderCaptchaPng(code);
    return {
      code,
      expiresAt,
      attemptsLeft: session.attemptsLeft,
      imageBuffer,
    };
  }

  getSession(guildId, userId) {
    const key = this._key(guildId, userId);
    const session = this.sessions.get(key);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(key);
      return null;
    }
    return session;
  }

  verify(guildId, userId, input) {
    const key = this._key(guildId, userId);
    const session = this.getSession(guildId, userId);
    if (!session) {
      return { ok: false, reason: 'expired', attemptsLeft: 0 };
    }

    const cleaned = String(input || '').trim();
    if (cleaned === session.code) {
      this.sessions.delete(key);
      return { ok: true, reason: 'matched', attemptsLeft: session.attemptsLeft };
    }

    session.attemptsLeft -= 1;
    if (session.attemptsLeft <= 0) {
      this.sessions.delete(key);
      return { ok: false, reason: 'exhausted', attemptsLeft: 0 };
    }

    return { ok: false, reason: 'mismatch', attemptsLeft: session.attemptsLeft };
  }

  cleanup() {
    const now = Date.now();
    for (const [key, session] of this.sessions.entries()) {
      if (now > session.expiresAt) {
        this.sessions.delete(key);
      }
    }
  }
}

module.exports = {
  CaptchaManager: new CaptchaManager(),
  renderCaptchaPng,
};
