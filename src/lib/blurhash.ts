import { statSync } from "node:fs";
import { decode, encode } from "blurhash";
import sharp from "sharp";

/** Width the hash is encoded from and decoded to; the result is a few hundred bytes. */
const SIZE = 32;

/** One per source file version, so an image used on several pages is hashed once per build. */
const cache = new Map<string, Promise<Placeholder>>();

export interface Placeholder {
  /** The BlurHash string. */
  hash: string;
  /** The hash decoded to a tiny PNG, ready for `background-image`. */
  dataUrl: string;
}

/**
 * A BlurHash placeholder for an imported image, made at build time like Astro's own image
 * optimisation: no client JavaScript decodes it, the page carries the decoded PNG inline.
 */
export function blurhash(image: ImageMetadata): Promise<Placeholder> {
  // Astro sets `fsPath` on imported images, but not enumerably and not in the type.
  const path = (image as ImageMetadata & { fsPath?: string }).fsPath;
  if (!path) {
    throw new Error(`blurhash: ${image.src} is not an imported image`);
  }
  // The modified time is in the key so a replaced file gets a new hash in a running dev server.
  const key = `${path}:${statSync(path).mtimeMs}`;
  let placeholder = cache.get(key);
  if (!placeholder) {
    placeholder = create(path);
    cache.set(key, placeholder);
  }
  return placeholder;
}

async function create(path: string): Promise<Placeholder> {
  const { data, info } = await sharp(path)
    .resize(SIZE, SIZE, { fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const hash = encode(
    new Uint8ClampedArray(data),
    info.width,
    info.height,
    4,
    3,
  );
  const pixels = decode(hash, info.width, info.height);
  const png = await sharp(Buffer.from(pixels), {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png()
    .toBuffer();
  return { hash, dataUrl: `data:image/png;base64,${png.toString("base64")}` };
}

/** Inline style that shows the placeholder behind an image until it has loaded. */
export const placeholderStyle = ({ dataUrl }: Placeholder) =>
  `background-image:url(${dataUrl});background-size:cover;background-position:center`;
