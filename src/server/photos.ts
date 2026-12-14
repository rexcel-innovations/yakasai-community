import "server-only";
import sharp from "sharp";

type Bytes = Uint8Array<ArrayBuffer>;
const bytes = (b: Buffer): Bytes => new Uint8Array(b);

async function open(file: File, maxBytes: number) {
  if (file.size === 0 || file.size > maxBytes) return null;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 });
    return ["jpeg", "png", "webp"].includes((await image.metadata()).format ?? "") ? image.rotate() : null;
  } catch {
    return null;
  }
}

// Both functions re-encode, which drops location data and anything hidden in the file.

export async function portrait(file: File) {
  const image = await open(file, 5_000_000);
  if (!image) return null;
  try {
    return bytes(await image.resize(480, 600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer());
  } catch {
    return null;
  }
}

export async function galleryImage(file: File) {
  const image = await open(file, 12_000_000);
  if (!image) return null;
  try {
    const large = await image.clone().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 76 }).toBuffer({ resolveWithObject: true });
    const small = await image.clone().resize(480, 480, { fit: "inside", withoutEnlargement: true }).webp({ quality: 68 }).toBuffer();
    return { large: bytes(large.data), small: bytes(small), width: large.info.width, height: large.info.height };
  } catch {
    return null;
  }
}
