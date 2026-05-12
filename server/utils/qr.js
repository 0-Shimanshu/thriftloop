import crypto from 'crypto';

export const createQrHash = (transactionId) => {
  return crypto
    .createHash('sha256')
    .update(`${transactionId}:${Date.now()}:${crypto.randomUUID()}`)
    .digest('hex');
};

export const verifyQrHash = (received, stored) => {
  if (!received || !stored) return false;
  const receivedBuffer = Buffer.from(received);
  const storedBuffer = Buffer.from(stored);
  if (receivedBuffer.length !== storedBuffer.length) return false;
  return crypto.timingSafeEqual(receivedBuffer, storedBuffer);
};
