import crypto from "node:crypto";

// Sem 0/O, 1/I/L para não confundir ao digitar. 10 símbolos de 32 = 50 bits, sorteados com crypto.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function newInviteCode(length = 10) {
  let code = "";
  for (let index = 0; index < length; index += 1) code += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return `FF-${code}`;
}
