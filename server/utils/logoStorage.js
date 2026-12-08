import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';

export const MAX_LOGO_FILE_SIZE = 5 * 1024 * 1024;
export const ALLOWED_LOGO_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']);
export const ALLOWED_LOGO_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
]);

export const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
export const LOGOS_ROOT = path.join(UPLOADS_ROOT, 'logos');

if (process.env.CLOUDINARY_URL) {
  cloudinary.config();
}

export const hasPngStructure = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 33 || !buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return false;
  }
  let offset = 8;
  let hasHeader = false;
  let hasData = false;
  let hasEnd = false;
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const end = offset + 12 + length;
    if (end > buffer.length) return false;
    if (type === 'IHDR') {
      if (length !== 13 || buffer.readUInt32BE(offset + 8) === 0 || buffer.readUInt32BE(offset + 12) === 0) return false;
      hasHeader = true;
    }
    if (type === 'IDAT') hasData = true;
    if (type === 'IEND') {
      hasEnd = length === 0 && end === buffer.length;
      break;
    }
    offset = end;
  }
  return hasHeader && hasData && hasEnd;
};

export const hasJpegStructure = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return false;
  let offset = 2;
  let hasFrame = false;
  while (offset + 1 < buffer.length) {
    if (buffer[offset] !== 0xff) return false;
    while (buffer[offset] === 0xff) offset++;
    const marker = buffer[offset++];
    if (marker === 0xd9) return hasFrame && offset === buffer.length;
    if (marker === 0xda) {
      const end = buffer.lastIndexOf(Buffer.from([0xff, 0xd9]));
      return hasFrame && end > offset + 2 && end + 2 === buffer.length;
    }
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > buffer.length) return false;
    const length = buffer.readUInt16BE(offset);
    if (length < 2 || offset + length > buffer.length) return false;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      if (length < 7 || buffer.readUInt16BE(offset + 3) === 0 || buffer.readUInt16BE(offset + 5) === 0) return false;
      hasFrame = true;
    }
    offset += length;
  }
  return false;
};

export const hasWebpStructure = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') {
    return false;
  }
  const riffSize = buffer.readUInt32LE(4);
  if (riffSize + 8 !== buffer.length) return false;
  let offset = 12;
  let hasImageChunk = false;
  while (offset + 8 <= buffer.length) {
    const type = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const end = offset + 8 + size + (size % 2);
    if (end > buffer.length) return false;
    if (['VP8 ', 'VP8L', 'VP8X'].includes(type) && size > 0) hasImageChunk = true;
    offset = end;
  }
  return hasImageChunk && offset === buffer.length;
};

export const detectRasterImageType = (buffer) => {
  if (hasJpegStructure(buffer)) return 'jpeg';
  if (hasPngStructure(buffer)) return 'png';
  if (hasWebpStructure(buffer)) return 'webp';
  return null;
};

const FORBIDDEN_SVG_PATTERNS = [
  /<!doctype\b/i,
  /<!entity\b/i,
  /<\?xml-stylesheet/i,
  /<\s*(script|foreignobject|iframe|frame|frameset|object|embed|applet|base|link|meta|audio|video)\b/i,
  /\bon[a-z]+\s*=/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*text\/html/i,
  /data\s*:\s*application\//i,
  /@import\b/i,
  /expression\s*\(/i,
];

const EXTERNAL_REF_PATTERN = /\b(?:href|xlink:href|src)\s*=\s*(['"])\s*(?:https?:)?\/\/[^'"]*\1/gi;
const CSS_EXTERNAL_URL_PATTERN = /url\s*\(\s*(['"]?)\s*(?:https?:)?\/\/[^)'"]*\1\s*\)/gi;

export const validateAndSanitizeSvg = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { valid: false, error: 'Empty SVG file.' };
  }
  // Check for binary control / null bytes
  if (buffer.includes(0x00)) {
    return { valid: false, error: 'Invalid binary bytes inside SVG file.' };
  }

  let text = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
  if (!text) {
    return { valid: false, error: 'Empty SVG content.' };
  }

  // Strip optional <?xml ...?> header and HTML comments safely before inspecting root tag
  text = text
    .replace(/^<\?xml\b[^?]*\?>\s*/i, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  if (!/^<svg\b[^>]*>[\s\S]*<\/svg>$/i.test(text)) {
    return { valid: false, error: 'SVG file must contain a single valid <svg> root element.' };
  }

  for (const pattern of FORBIDDEN_SVG_PATTERNS) {
    if (pattern.test(text)) {
      return {
        valid: false,
        error: 'Uploaded SVG contains unsafe or forbidden active content (scripts, event handlers, entities, or external stylesheets).',
      };
    }
  }

  // Strip any external remote URL references inside SVG attributes or CSS url(...)
  const sanitized = text
    .replace(EXTERNAL_REF_PATTERN, '')
    .replace(CSS_EXTERNAL_URL_PATTERN, 'none')
    .trim();

  return {
    valid: true,
    buffer: Buffer.from(sanitized, 'utf8'),
    format: 'svg',
  };
};

export const validateAndPrepareLogoUpload = ({ buffer, mimetype, originalname }) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { valid: false, error: 'No logo image uploaded.' };
  }
  if (buffer.length > MAX_LOGO_FILE_SIZE) {
    return { valid: false, error: 'Logo file must be 5 MB or smaller.' };
  }

  const ext = path.extname(originalname || '').toLowerCase();
  const normalizedMime = String(mimetype || '').toLowerCase();
  if (!ALLOWED_LOGO_EXTENSIONS.has(ext) || !ALLOWED_LOGO_MIME_TYPES.has(normalizedMime)) {
    return {
      valid: false,
      error: 'Unsupported file type. Allowed formats: PNG, JPG/JPEG, SVG, and WEBP.',
    };
  }

  if (ext === '.svg' || normalizedMime === 'image/svg+xml') {
    if (ext !== '.svg' || normalizedMime !== 'image/svg+xml') {
      return { valid: false, error: 'SVG upload extension and MIME type must both match image/svg+xml.' };
    }
    const svgResult = validateAndSanitizeSvg(buffer);
    if (!svgResult.valid) return svgResult;
    return {
      valid: true,
      buffer: svgResult.buffer,
      format: 'svg',
      ext: '.svg',
    };
  }

  const detected = detectRasterImageType(buffer);
  const expectedMimes = detected === 'jpeg'
    ? new Set(['image/jpeg', 'image/jpg'])
    : new Set([`image/${detected}`]);
  const expectedExts = detected === 'jpeg'
    ? new Set(['.jpg', '.jpeg'])
    : new Set([`.${detected}`]);

  if (!detected || !expectedMimes.has(normalizedMime) || !expectedExts.has(ext)) {
    return {
      valid: false,
      error: 'Uploaded image failed binary format verification. Please upload a valid PNG, JPG, WEBP, or SVG file.',
    };
  }

  const normalizedExt = detected === 'jpeg' ? '.jpg' : `.${detected}`;
  const normalizedFormat = detected === 'jpeg' ? 'jpg' : detected;
  return {
    valid: true,
    buffer,
    format: normalizedFormat,
    ext: normalizedExt,
  };
};

const safeTenantDirSegment = (tenantId) => {
  const clean = String(tenantId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!clean) throw new Error('Invalid tenant ID for asset storage.');
  return clean;
};

export const storeCafeLogoAsset = async ({ buffer, tenantId, format, ext }) => {
  const safeTenant = safeTenantDirSegment(tenantId);

  if (process.env.CLOUDINARY_URL && format !== 'svg') {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `brewhaus/tenants/${safeTenant}/logos`,
          resource_type: 'image',
        },
        (error, uploaded) => {
          if (error) return reject(error);
          resolve(uploaded);
        }
      );
      stream.end(buffer);
    });

    return {
      imageUrl: result.secure_url,
      storage: 'cloudinary',
      publicId: result.public_id,
      format,
    };
  }

  const tenantLogoDir = path.join(LOGOS_ROOT, safeTenant);
  await fs.mkdir(tenantLogoDir, { recursive: true });
  const filename = `${crypto.randomUUID()}${ext}`;
  const destination = path.join(tenantLogoDir, filename);
  await fs.writeFile(destination, buffer, { mode: 0o644 });

  return {
    imageUrl: `/uploads/logos/${safeTenant}/${filename}`,
    storage: 'local',
    publicId: filename,
    format,
  };
};

export const validateTenantLogoAssetUrl = (rawUrl, tenantId) => {
  const clean = String(rawUrl || '').trim();
  if (!clean) return { valid: true, url: '' };
  if (clean.length > 2048) {
    return { valid: false, code: 'VALIDATION_ERROR', error: 'Logo URL exceeds maximum length.' };
  }

  if (clean.startsWith('/uploads/')) {
    const normalized = path.posix.normalize(clean);
    if (normalized.includes('..')) {
      return { valid: false, code: 'VALIDATION_ERROR', error: 'Invalid asset path.' };
    }
    const safeTenant = safeTenantDirSegment(tenantId);
    if (normalized.startsWith('/uploads/logos/')) {
      const expectedPrefix = `/uploads/logos/${safeTenant}/`;
      if (!normalized.startsWith(expectedPrefix)) {
        return {
          valid: false,
          code: 'CROSS_TENANT_ASSET_FORBIDDEN',
          status: 403,
          error: 'Unauthorized access to another café logo asset.',
        };
      }
    }
    return { valid: true, url: normalized };
  }

  try {
    const parsed = new URL(clean);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return {
        valid: false,
        code: 'VALIDATION_ERROR',
        error: 'Logo URL must use HTTPS, HTTP, or an uploaded asset path.',
      };
    }
    return { valid: true, url: parsed.toString() };
  } catch {
    return {
      valid: false,
      code: 'VALIDATION_ERROR',
      error: 'Logo URL format is invalid.',
    };
  }
};

export const cleanupUnusedLocalLogoAsset = async ({ candidateUrl, currentTenantId, TenantModel }) => {
  const clean = String(candidateUrl || '').trim();
  if (!clean || !currentTenantId) return false;

  const safeTenant = safeTenantDirSegment(currentTenantId);
  const expectedPrefix = `/uploads/logos/${safeTenant}/`;
  const normalized = path.posix.normalize(clean);
  if (!normalized.startsWith(expectedPrefix)) {
    return false;
  }

  const filename = normalized.slice(expectedPrefix.length);
  if (!filename || filename.includes('/') || filename.includes('..')) {
    return false;
  }

  const stillReferencedByAnyTenant = await TenantModel.exists({
    $or: [
      { 'branding.logo': normalized },
      { 'branding.logoConfig.imageUrl': normalized },
      { 'settings.logoUrl': normalized },
      { 'branding.previousLogo.imageUrl': normalized },
    ],
  });

  if (stillReferencedByAnyTenant) {
    return false;
  }

  const filePath = path.resolve(LOGOS_ROOT, safeTenant, filename);
  const allowedBase = path.resolve(LOGOS_ROOT, safeTenant) + path.sep;
  if (!filePath.startsWith(allowedBase)) {
    return false;
  }

  try {
    await fs.unlink(filePath);
    return true;
  } catch {
    return false;
  }
};
