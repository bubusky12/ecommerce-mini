import crypto from 'crypto';

const getApiBase = () => process.env.TRIPAY_MODE === 'production'
  ? 'https://tripay.co.id/api'
  : 'https://tripay.co.id/api-sandbox';

export const tripayConfigured = () => Boolean(
  process.env.TRIPAY_API_KEY &&
  process.env.TRIPAY_PRIVATE_KEY &&
  process.env.TRIPAY_MERCHANT_CODE
);

export const createTripaySignature = (merchantRef, amount) => crypto
  .createHmac('sha256', process.env.TRIPAY_PRIVATE_KEY)
  .update(`${process.env.TRIPAY_MERCHANT_CODE}${merchantRef}${amount}`)
  .digest('hex');

export const verifyTripayCallback = (rawBody, signature) => {
  if (!rawBody || !signature || !process.env.TRIPAY_PRIVATE_KEY) return false;
  const expected = crypto.createHmac('sha256', process.env.TRIPAY_PRIVATE_KEY)
    .update(rawBody)
    .digest('hex');
  const actualBuffer = Buffer.from(signature, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  return actualBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(actualBuffer, expectedBuffer);
};

export const tripayRequest = async (endpoint, options = {}) => {
  if (!tripayConfigured()) {
    throw new Error('Tripay belum dikonfigurasi. Isi TRIPAY_API_KEY, TRIPAY_PRIVATE_KEY, dan TRIPAY_MERCHANT_CODE.');
  }

  const response = await fetch(`${getApiBase()}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${process.env.TRIPAY_API_KEY}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  const data = await response.json();
  if (!response.ok || data.success === false) {
    throw new Error(data.message || `Tripay request gagal (${response.status})`);
  }
  return data;
};

