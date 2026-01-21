// BLE message decryption

import CryptoJS from 'crypto-js';

const decryptPayload = (ciphertextHex, aesKeyHex) => {
  const encrypted = CryptoJS.enc.Hex.parse(ciphertextHex);
  const key = CryptoJS.enc.Hex.parse(aesKeyHex);

  const decrypted = CryptoJS.AES.decrypt(
    { ciphertext: encrypted },
    key,
    { mode: CryptoJS.mode.ECB, padding: CryptoJS.pad.Pkcs7 }
  );

  return decrypted.toString(CryptoJS.enc.Utf8);
};

const encryptPayload = (payload, aesKeyHex) => {
  const key = CryptoJS.enc.Hex.parse(aesKeyHex);
  const plaintext = JSON.stringify(payload);

  const encrypted = CryptoJS.AES.encrypt(plaintext, key, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7,
  });

  return encrypted.ciphertext.toString(CryptoJS.enc.Hex);
};

export { decryptPayload, encryptPayload };
