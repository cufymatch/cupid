const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

async function run() {
  const src = 'C:/Users/Aditya Chauhan/Desktop/Cup/photos/logo.png';
  const img = sharp(src);
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  // 1. Flood fill from corners to eliminate outer black background
  const visited = new Uint8Array(width * height);
  const queue = [0, width - 1, (height - 1) * width, height * width - 1];
  for (const idx of queue) visited[idx] = 1;

  let head = 0;
  while(head < queue.length) {
    const curr = queue[head++];
    const cx = curr % width;
    const cy = Math.floor(curr / width);

    const neighbors = [
      [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]
    ];
    for (const [nx, ny] of neighbors) {
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        const nidx = ny * width + nx;
        if (!visited[nidx]) {
          const r = data[nidx * 3];
          const g = data[nidx * 3 + 1];
          const b = data[nidx * 3 + 2];
          // Outer black background
          if (r < 35 && g < 35 && b < 35) {
            visited[nidx] = 1;
            queue.push(nidx);
          }
        }
      }
    }
  }

  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = data[i * 3];
    rgba[i * 4 + 1] = data[i * 3 + 1];
    rgba[i * 4 + 2] = data[i * 3 + 2];
    rgba[i * 4 + 3] = visited[i] ? 0 : 255;
  }

  // Smooth trim
  const squirclePngBuf = await sharp(rgba, { raw: { width, height, channels: 4 } })
    .png()
    .trim()
    .toBuffer();

  const publicDir = 'C:/Users/Aditya Chauhan/Desktop/Cup/cupid-app/public';
  
  // 512x512 transparent logo for web & app icons
  const logo512Buf = await sharp(squirclePngBuf)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  fs.writeFileSync(path.join(publicDir, 'logo.png'), logo512Buf);
  fs.writeFileSync(path.join(publicDir, 'icon.png'), logo512Buf);
  fs.writeFileSync(path.join(publicDir, 'photos', 'logo.png'), logo512Buf);
  console.log('Successfully wrote public logo files');

  // Android mipmap densities
  const densities = [
    { name: 'mipmap-mdpi', size: 48, fgSize: 108 },
    { name: 'mipmap-hdpi', size: 72, fgSize: 162 },
    { name: 'mipmap-xhdpi', size: 96, fgSize: 216 },
    { name: 'mipmap-xxhdpi', size: 144, fgSize: 324 },
    { name: 'mipmap-xxxhdpi', size: 192, fgSize: 432 },
  ];

  const resDir = 'C:/Users/Aditya Chauhan/Desktop/Cup/cupid-app/android/app/src/main/res';

  for (const d of densities) {
    const dir = path.join(resDir, d.name);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    // 1. ic_launcher.png (Legacy squircle icon with transparent corners)
    await sharp(logo512Buf)
      .resize(d.size, d.size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(path.join(dir, 'ic_launcher.png'));

    // 2. ic_launcher_round.png (Circular masked icon)
    const circleSvg = `<svg width="${d.size}" height="${d.size}"><circle cx="${d.size/2}" cy="${d.size/2}" r="${d.size/2}" fill="#000000"/></svg>`;
    const innerLogoSize = Math.round(d.size * 0.90);
    const innerLogo = await sharp(logo512Buf)
      .resize(innerLogoSize, innerLogoSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();

    const roundBase = await sharp({
      create: {
        width: d.size,
        height: d.size,
        channels: 4,
        background: { r: 253, g: 236, b: 216, alpha: 1 }
      }
    })
    .composite([{ input: innerLogo, gravity: 'center' }])
    .png()
    .toBuffer();

    await sharp(roundBase)
      .composite([{ input: Buffer.from(circleSvg), blend: 'dest-in' }])
      .png()
      .toFile(path.join(dir, 'ic_launcher_round.png'));

    // 3. ic_launcher_foreground.png (Adaptive icon foreground: 108dp base canvas)
    const fgContentSize = Math.round(d.fgSize * 0.72);
    const fgLogo = await sharp(logo512Buf)
      .resize(fgContentSize, fgContentSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();

    await sharp({
      create: {
        width: d.fgSize,
        height: d.fgSize,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      }
    })
    .composite([{ input: fgLogo, gravity: 'center' }])
    .png()
    .toFile(path.join(dir, 'ic_launcher_foreground.png'));

    console.log(`Generated android icons for ${d.name}`);
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
