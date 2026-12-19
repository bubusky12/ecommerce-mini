import nodemailer from 'nodemailer';
import { pool } from '../config/database.js';

const smtpConfigured = () => Boolean(
  process.env.SMTP_HOST &&
  process.env.SMTP_USER &&
  process.env.SMTP_PASS &&
  (process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER)
);

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character]));

const formatPrice = (amount) => new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
}).format(Number(amount) || 0);

export const sendPaidOrderInvoice = async (orderId) => {
  if (!smtpConfigured()) return;

  try {
    const [orders] = await pool.execute(
      `SELECT o.order_id, o.product_name, o.product_price, o.quantity, o.total_price,
              o.customer_name, o.customer_email, o.paid_at, o.product_type,
              o.digital_download_token, o.digital_download_expires_at,
              pt.payment_method, pt.reference
       FROM orders o
       LEFT JOIN payment_transactions pt ON pt.order_id = o.id AND pt.gateway = 'tripay'
       WHERE o.order_id = ? AND o.payment_status = 'paid'
       LIMIT 1`,
      [orderId]
    );
    const order = orders[0];
    if (!order?.customer_email) {
      console.warn(`Invoice email skipped for order ${orderId}: customer email is missing.`);
      return;
    }

    const port = Number(process.env.SMTP_PORT) || 587;
    const secure = String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    const storeName = process.env.SMTP_FROM_NAME || 'Toko Online';
    const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
    const customerName = escapeHtml(order.customer_name || 'Pelanggan');
    const productName = escapeHtml(order.product_name || 'Produk');
    const orderNumber = escapeHtml(order.order_id);
    const paymentMethod = escapeHtml(order.payment_method || 'Tripay');
    const reference = escapeHtml(order.reference || '-');
    const downloadUrl = order.product_type === 'digital' && order.digital_download_token
      ? `${(process.env.FRONTEND_URL || 'http://localhost:8081').replace(/\/$/, '')}/download/${encodeURIComponent(order.digital_download_token)}`
      : null;
    const downloadExpiry = order.digital_download_expires_at
      ? new Date(order.digital_download_expires_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })
      : null;
    const paidAt = order.paid_at
      ? new Date(order.paid_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })
      : new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    const quantity = Number(order.quantity) || 1;
    const itemTotal = Number(order.product_price) * quantity;
    const total = formatPrice(order.total_price);

    await transporter.sendMail({
      from: `"${storeName.replace(/[\r\n"]/g, '')}" <${fromEmail}>`,
      to: order.customer_email,
      subject: `Invoice pembayaran ${orderNumber} - ${storeName}`,
      text: [
        `Halo ${order.customer_name || 'Pelanggan'},`,
        '',
        `Pembayaran pesanan ${order.order_id} berhasil diterima.`,
        `Produk: ${order.product_name}`,
        `Jumlah: ${quantity}`,
        `Total: ${total}`,
        `Metode pembayaran: ${order.payment_method || 'Tripay'}`,
        `Referensi pembayaran: ${order.reference || '-'}`,
        `Waktu pembayaran: ${paidAt} WIB`,
        ...(downloadUrl ? [`Link download: ${downloadUrl}`, `Link berlaku sampai: ${downloadExpiry} WIB`] : []),
        '',
        `Terima kasih telah berbelanja di ${storeName}.`,
      ].join('\n'),
      html: `
        <div style="margin:0;background:#f5f5f5;padding:32px 16px;font-family:Arial,sans-serif;color:#171717">
          <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #e5e5e5;border-radius:12px;overflow:hidden">
            <div style="padding:24px 28px;background:#171717;color:#fff;font-size:20px;font-weight:700">${escapeHtml(storeName)}</div>
            <div style="padding:28px">
              <h1 style="margin:0 0 8px;font-size:22px">Pembayaran berhasil</h1>
              <p style="margin:0 0 24px;color:#525252">Halo ${customerName}, pembayaran Anda sudah kami terima. Berikut invoice pesanan Anda.</p>
              <div style="padding:16px;background:#f5f5f5;border-radius:8px;margin-bottom:20px">
                <div style="color:#737373;font-size:13px">Nomor pesanan</div>
                <div style="margin-top:4px;font-weight:700">${orderNumber}</div>
              </div>
              <table style="width:100%;border-collapse:collapse">
                <tr><td style="padding:10px 0;border-bottom:1px solid #eee">${productName} × ${quantity}</td><td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right">${formatPrice(itemTotal)}</td></tr>
                <tr><td style="padding:14px 0;font-weight:700">Total dibayar</td><td style="padding:14px 0;text-align:right;font-size:18px;font-weight:700">${total}</td></tr>
              </table>
              <div style="margin-top:18px;color:#525252;font-size:14px;line-height:1.8">
                Metode: ${paymentMethod}<br />
                Referensi: ${reference}<br />
                Waktu pembayaran: ${escapeHtml(paidAt)} WIB
              </div>
              ${downloadUrl ? `<div style="margin-top:24px"><a href="${escapeHtml(downloadUrl)}" style="display:inline-block;padding:12px 18px;background:#171717;color:#fff;text-decoration:none;border-radius:8px;font-weight:700">Download produk digital</a><p style="font-size:12px;color:#737373">Tautan berlaku sampai ${escapeHtml(downloadExpiry)} WIB.</p></div>` : ''}
              <p style="margin:24px 0 0;color:#525252">Terima kasih telah berbelanja di ${escapeHtml(storeName)}.</p>
            </div>
          </div>
        </div>
      `,
    });
    console.log(`Invoice email sent for order ${order.order_id}.`);
  } catch (error) {
    console.error(`Failed to send invoice email for order ${orderId}:`, error.message);
  }
};
