// Fixed QR version 1-L, numeric mode, mask 0. Only the demo reader token is encoded.
export function numericQr(token) {
  if (!/^\d{20}$/.test(token)) throw new Error('Unsupported demo QR token');
  const bits = [];
  const append = (value, count) => {
    for (let bit = count - 1; bit >= 0; bit--) bits.push((value >>> bit) & 1);
  };
  append(1, 4);
  append(token.length, 10);
  for (const chunk of token.match(/.{1,3}/g)) append(Number(chunk), chunk.length * 3 + 1);
  append(0, 4);
  while (bits.length % 8) bits.push(0);
  const bytes = [];
  while (bits.length) bytes.push(bits.splice(0, 8).reduce((value, bit) => (value << 1) | bit, 0));
  for (let index = 0; bytes.length < 19; index++) bytes.push(index % 2 ? 0x11 : 0xec);

  const multiply = (a, b) => {
    let product = 0;
    for (let bit = 7; bit >= 0; bit--) {
      product = (product << 1) ^ ((product >>> 7) * 0x11d);
      product ^= ((b >>> bit) & 1) * a;
    }
    return product;
  };
  const generator = [127, 122, 154, 164, 11, 68, 117];
  const remainder = Array(7).fill(0);
  for (const byte of bytes) {
    const factor = byte ^ remainder.shift();
    remainder.push(0);
    for (let i = 0; i < 7; i++) remainder[i] ^= multiply(generator[i], factor);
  }
  for (const byte of [...bytes, ...remainder]) append(byte, 8);

  const size = 21;
  const modules = Array.from({ length: size }, () => Array(size).fill(null));
  const set = (x, y, value) => {
    if (x >= 0 && x < size && y >= 0 && y < size) modules[y][x] = Number(value);
  };
  for (const [cx, cy] of [[3, 3], [17, 3], [3, 17]]) {
    for (let y = -4; y <= 4; y++) {
      for (let x = -4; x <= 4; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        set(cx + x, cy + y, d !== 2 && d !== 4);
      }
    }
  }
  for (let i = 8; i < 13; i++) {
    set(i, 6, i % 2 === 0);
    set(6, i, i % 2 === 0);
  }
  const formatBit = i => (0x77c4 >>> i) & 1;
  for (let i = 0; i < 6; i++) set(8, i, formatBit(i));
  set(8, 7, formatBit(6));
  set(8, 8, formatBit(7));
  set(7, 8, formatBit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, formatBit(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, formatBit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, formatBit(i));
  set(8, size - 8, 1);

  let cursor = 0;
  let up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let i = 0; i < size; i++) {
      const y = up ? size - 1 - i : i;
      for (const x of [right, right - 1]) {
        if (modules[y][x] === null) set(x, y, bits[cursor++] ^ Number((x + y) % 2 === 0));
      }
    }
    up = !up;
  }
  return modules;
}

export function paintQr(canvas, token) {
  const scale = 7;
  const matrix = numericQr(token);
  canvas.width = canvas.height = (matrix.length + 8) * scale;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#171126';
  matrix.forEach((row, y) => row.forEach((on, x) => {
    if (on) context.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
  }));
}
