const crypto = require('crypto');

const algorithm = 'aes-256-gcm';
const keyLength = 32;
const ivLength = 16;
const saltLength = 64;
const tagLength = 16;

const getKey = (salt) => {
  const encryptionKey = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET || 'default-encryption-key-change-in-production';
  return crypto.pbkdf2Sync(encryptionKey, salt, 100000, keyLength, 'sha512');
};

const encrypt = (plaintext) => {
  if (!plaintext) return null;
  
  const text = typeof plaintext === 'string' ? plaintext : JSON.stringify(plaintext);
  
  const salt = crypto.randomBytes(saltLength);
  const iv = crypto.randomBytes(ivLength);
  const key = getKey(salt);
  
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const tag = cipher.getAuthTag();
  
  const encryptedData = {
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    encrypted: encrypted
  };
  
  return JSON.stringify(encryptedData);
};

const decrypt = (encryptedText) => {
  if (!encryptedText) return null;
  
  try {
    let encryptedData;
    try {
      encryptedData = typeof encryptedText === 'string' 
        ? JSON.parse(encryptedText) 
        : encryptedText;
    } catch (e) {
      return encryptedText;
    }
    
    const { salt, iv, tag, encrypted } = encryptedData;
    
    if (!salt || !iv || !tag || !encrypted) {
      return encryptedText;
    }
    
    const key = getKey(Buffer.from(salt, 'hex'));
    const decipher = crypto.createDecipheriv(algorithm, key, Buffer.from(iv, 'hex'));
    
    decipher.setAuthTag(Buffer.from(tag, 'hex'));
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('解密失败:', error.message);
    return null;
  }
};

const hash = (data) => {
  if (!data) return null;
  const text = typeof data === 'string' ? data : JSON.stringify(data);
  return crypto.createHash('sha256').update(text).digest('hex');
};

const generateSecureId = (length = 32) => {
  return crypto.randomBytes(length).toString('hex');
};

const constantTimeCompare = (a, b) => {
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
};

module.exports = {
  encrypt,
  decrypt,
  hash,
  generateSecureId,
  constantTimeCompare
};
