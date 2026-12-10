const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const sections = ['bang', 'side', 'eye', 'brow', 'mouth', 'top', 'bottom'];
const validId = (id) => typeof id === 'string' && /^[a-z][a-z0-9-]*$/.test(id);
const data = (bytes) => 'data:image/png;base64,' + bytes.toString('base64');

function cropped(image, mask = false) {
  let x = image.width;
  let y = image.height;
  let right = 0;
  let bottom = 0;
  for (let row = 0; row < image.height; row++) {
    for (let col = 0; col < image.width; col++) {
      if (!image.data[(row * image.width + col) * 4 + 3]) continue;
      x = Math.min(x, col);
      y = Math.min(y, row);
      right = Math.max(right, col + 1);
      bottom = Math.max(bottom, row + 1);
    }
  }
  const width = right - x;
  const height = bottom - y;
  if (width <= 0 || height <= 0) throw new Error('Empty character layer.');
  const tile = new PNG({ width, height });
  PNG.bitblt(image, tile, x, y, width, height, 0, 0);
  if (mask) {
    for (let i = 0; i < tile.data.length; i += 4) {
      tile.data.fill(255, i, i + 3);
      tile.data[i + 3] = 255 - tile.data[i + 3];
    }
  }
  return { x, y, width, height, uri: data(PNG.sync.write(tile, { deflateLevel: 9 })) };
}

function compileCatalog(root) {
  const read = (file) => fs.readFileSync(path.join(root, file));
  const manifest = JSON.parse(read('manifest.json'));
  const { width, height, faces, defaults, groups } = manifest;
  function decode(file) {
    const image = PNG.sync.read(read(file));
    if (image.width !== width || image.height !== height) throw new Error('Unexpected canvas size: ' + file);
    return image;
  }

  if (width !== 1080 || height !== 1337 || !faces.length ||
    faces.some((id) => !validId(id)) || new Set(faces).size !== faces.length) {
    throw new Error('The wardrobe needs a 1080 × 1337 canvas and unique face IDs.');
  }

  const body = decode('base/body.png');
  const bodyMask = decode('base/body-mask.png');
  for (let i = 3; i < body.data.length; i += 4) {
    body.data[i] = Math.round(body.data[i] * (255 - bodyMask.data[i]) / 255);
  }

  const catalog = {
    body: cropped(body),
    faces: Object.fromEntries(faces.map((id) => [id, cropped(decode(`base/${id}.png`))])),
    defaults,
    groups: {},
  };
  for (const section of sections) {
    const ids = new Set();
    catalog.groups[section] = groups[section].map(({ id, label, face }) => {
      if (!validId(id) || ids.has(id) || !label || (face != null && !faces.includes(face))) {
        throw new Error(`Invalid or duplicate wardrobe entry: ${section}/${id}`);
      }
      ids.add(id);
      const prefix = `${section}/${id}`;
      const mask = `${prefix}/mask.png`;
      return {
        id, label, face,
        art: cropped(decode(`${prefix}/art.png`)),
        thumb: data(read(`${prefix}/thumbnail.png`)),
        mask: fs.existsSync(path.join(root, mask)) ? cropped(decode(mask), true) : undefined,
      };
    });
    for (const [profile, selection] of Object.entries(defaults)) {
      if (!ids.has(selection[section]) && !(section === 'brow' && selection[section] === null)) {
        throw new Error(`Replace the removed default ${section} in ${profile}.`);
      }
    }
  }

  const output = path.join(root, 'catalog.generated.json');
  const built = JSON.stringify(catalog) + '\n';
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(output, 'utf-8') !== built) throw new Error('Run npm run assets:wardrobe to update the catalog.');
  } else {
    fs.writeFileSync(output, built);
  }
}

const wardrobe = path.join(__dirname, '..', 'assets', 'wardrobe');
compileCatalog(wardrobe);
compileCatalog(path.join(wardrobe, 'male'));
