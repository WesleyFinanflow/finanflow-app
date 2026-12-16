import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidProfilePhoto } from "./profile-photo.js";

const url = (mime, bytes) => `data:image/${mime};base64,${Buffer.from(bytes).toString("base64")}`;
const pad = (head) => [...head, ...new Array(20).fill(1)];

test("aceita JPEG, PNG e WebP de verdade", () => {
  assert.equal(isValidProfilePhoto(url("jpeg", pad([0xff, 0xd8, 0xff, 0xe0]))), true);
  assert.equal(isValidProfilePhoto(url("png", pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))), true);
  assert.equal(isValidProfilePhoto(url("webp", [...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP"), 1, 2])), true);
});

test("recusa texto, HTML ou script depois do cabeçalho", () => {
  assert.equal(isValidProfilePhoto('data:image/png;base64,"><script>alert(1)</script>'), false);
  assert.equal(isValidProfilePhoto("data:image/png;base64,<svg onload=alert(1)>"), false);
  assert.equal(isValidProfilePhoto(url("png", Buffer.from("isto nao e uma imagem de verdade, e so texto"))), false);
});

test("recusa tipo declarado diferente do conteúdo, SVG e tamanho excessivo", () => {
  assert.equal(isValidProfilePhoto(url("png", pad([0xff, 0xd8, 0xff, 0xe0]))), false);
  assert.equal(isValidProfilePhoto(`data:image/svg+xml;base64,${Buffer.from("<svg/>").toString("base64")}`), false);
  assert.equal(isValidProfilePhoto("data:image/jpeg;base64," + "A".repeat(120000)), false);
  assert.equal(isValidProfilePhoto(undefined), false);
});
