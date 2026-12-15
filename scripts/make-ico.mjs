import fs from 'node:fs';

// 用法：node scripts/make-ico.mjs <输出.ico> <png...>
// 把若干张 PNG（建议 16/24/32/48/64/128/256）合成一个多尺寸 Windows ICO。
const [outFile, ...inputs] = process.argv.slice(2);
if (!outFile || !inputs.length) {
  console.error('用法：node scripts/make-ico.mjs <输出.ico> <png...>');
  process.exit(1);
}

const images = inputs.map((file) => {
  const buf = fs.readFileSync(file);
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') {
    throw new Error(`不是有效的 PNG：${file}`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width !== height || width > 256) {
    throw new Error(`图标尺寸不合规（需正方形且不超过 256）：${file} ${width}x${height}`);
  }
  return { buf, width, height };
}).sort((a, b) => a.width - b.width);

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(images.length, 4);

const entries = Buffer.alloc(16 * images.length);
let offset = 6 + entries.length;
images.forEach((img, index) => {
  const pos = index * 16;
  entries.writeUInt8(img.width >= 256 ? 0 : img.width, pos);
  entries.writeUInt8(img.height >= 256 ? 0 : img.height, pos + 1);
  entries.writeUInt8(0, pos + 2);
  entries.writeUInt8(0, pos + 3);
  entries.writeUInt16LE(1, pos + 4); // color planes
  entries.writeUInt16LE(32, pos + 6); // bits per pixel
  entries.writeUInt32LE(img.buf.length, pos + 8);
  entries.writeUInt32LE(offset, pos + 12);
  offset += img.buf.length;
});

fs.writeFileSync(outFile, Buffer.concat([header, entries, ...images.map((img) => img.buf)]));
console.log(`已生成 ${outFile}（${images.map((img) => `${img.width}x${img.height}`).join(' / ')}）`);
