// Foto de perfil enviada como data URL. Antes só o começo do texto era conferido ("data:image/png;base64,"),
// então qualquer coisa depois dele era aceita e guardada. Agora o resto precisa ser base64 de verdade e
// os primeiros bytes precisam bater com o tipo declarado (JPEG, PNG ou WebP).
const MAX_CHARS = 120000;
const MAGIC = {
  jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a,
  webp: (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
};

export function isValidProfilePhoto(value) {
  if (typeof value !== "string" || value.length > MAX_CHARS) return false;
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const bytes = Buffer.from(match[2], "base64");
  return bytes.length >= 12 && MAGIC[match[1]](bytes);
}
