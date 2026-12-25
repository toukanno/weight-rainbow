// Keep the password outside application state. Only an authenticated plaintext
// ever reaches the ordinary JSON preview. Bound input sizes before decoding.
const encode = (bytes) => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 16384) text += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(text);
};
const decode = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const utf8 = new TextEncoder();
async function backupKey(password, salt, usage) {
  const raw = await crypto.subtle.importKey("raw", utf8.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    [usage]
  );
}
export async function protectBackup(payload, password) {
  if (password.length < 12) throw Error("password");
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await backupKey(password, salt, "encrypt");
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    utf8.encode(JSON.stringify(payload))
  );
  return { rainbowEncrypted: 1, salt: encode(salt), iv: encode(iv), data: encode(new Uint8Array(encrypted)) };
}
export async function unlockBackup(file, password) {
  if (
    file.rainbowEncrypted !== 1 ||
    file.salt?.length !== 24 ||
    file.iv?.length !== 16 ||
    typeof file.data !== "string" ||
    file.data.length > 16 * 1024 * 1024
  )
    throw Error("format");
  const salt = decode(file.salt),
    iv = decode(file.iv);
  if (salt.length !== 16 || iv.length !== 12) throw Error("format");
  const key = await backupKey(password, salt, "decrypt");
  const bytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, decode(file.data));
  return JSON.parse(new TextDecoder().decode(bytes));
}
