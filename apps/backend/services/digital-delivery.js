import crypto from 'crypto';
import { pool } from '../config/database.js';

const DOWNLOAD_VALID_DAYS = 30;

export const prepareDigitalDownload = async (orderId) => {
  const [rows] = await pool.execute(
    `SELECT product_type, digital_download_token
     FROM orders WHERE order_id = ? AND payment_status = 'paid' LIMIT 1`,
    [orderId]
  );
  const order = rows[0];
  if (!order || order.product_type !== 'digital') return null;

  if (!order.digital_download_token) {
    const token = crypto.randomBytes(32).toString('hex');
    await pool.execute(
      `UPDATE orders
       SET digital_download_token = ?, digital_download_expires_at = DATE_ADD(NOW(), INTERVAL ${DOWNLOAD_VALID_DAYS} DAY)
       WHERE order_id = ? AND payment_status = 'paid' AND product_type = 'digital'
         AND digital_download_token IS NULL`,
      [token, orderId]
    );
  }

  const [updatedRows] = await pool.execute(
    `SELECT digital_download_token, digital_download_expires_at
     FROM orders WHERE order_id = ? AND payment_status = 'paid' AND product_type = 'digital' LIMIT 1`,
    [orderId]
  );
  return updatedRows[0] || null;
};
