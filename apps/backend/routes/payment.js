import express from 'express';
import { pool } from '../config/database.js';
import { createTripaySignature, tripayConfigured, tripayRequest, verifyTripayCallback } from '../services/tripay.js';
import { sendPaidOrderInvoice } from '../services/invoice-email.js';
import { prepareDigitalDownload } from '../services/digital-delivery.js';

const router = express.Router();

router.get('/tripay/channels', async (_req, res) => {
  try {
    const result = await tripayRequest('/merchant/payment-channel');
    res.json({ success: true, data: result.data });
  } catch (error) {
    res.status(503).json({ success: false, error: error.message });
  }
});

router.post('/tripay/create', async (req, res) => {
  try {
    if (!tripayConfigured()) {
      return res.status(503).json({ success: false, error: 'Tripay belum dikonfigurasi. Lengkapi kredensial sandbox di backend/.env.' });
    }

    const {
      orderId, productId, productName, productPrice, quantity, basePrice,
      totalPrice, customerName, customerEmail, customerPhone,
      customerAddress, notes,
    } = req.body;
    const amount = Number(totalPrice);
    const qty = Number(quantity);
    const subtotal = Number(basePrice ?? totalPrice);

    if (!orderId || !productId || !productName || !Number.isInteger(qty) || qty < 1 ||
        !customerName || !customerEmail || !customerPhone ||
        !Number.isSafeInteger(amount) || amount < 1 || !Number.isSafeInteger(subtotal) || amount !== subtotal) {
      return res.status(400).json({ success: false, error: 'Data pesanan atau email tidak valid.' });
    }

    const [productRows] = await pool.execute(
      'SELECT product_type, digital_file_key, digital_file_name FROM products WHERE id = ? LIMIT 1',
      [productId]
    );
    if (!productRows.length) return res.status(404).json({ success: false, error: 'Produk tidak ditemukan.' });
    const product = productRows[0];
    if (product.product_type !== 'digital' && !customerAddress) {
      return res.status(400).json({ success: false, error: 'Alamat wajib diisi untuk produk fisik.' });
    }
    if (product.product_type === 'digital' && !product.digital_file_key) {
      return res.status(409).json({ success: false, error: 'File produk digital belum tersedia.' });
    }

    const [existing] = await pool.execute(
      `SELECT pt.reference, pt.payment_method, pt.amount, pt.checkout_url, pt.status, pt.expired_time
       FROM payment_transactions pt JOIN orders o ON o.id = pt.order_id
       WHERE o.order_id = ? AND pt.gateway = 'tripay' LIMIT 1`,
      [orderId]
    );
    if (existing.length) return res.json({ success: true, data: existing[0] });

    const [orders] = await pool.execute('SELECT id, payment_status FROM orders WHERE order_id = ? LIMIT 1', [orderId]);
    if (!orders.length) {
      await pool.execute(
        `INSERT INTO orders (
          order_id, product_id, product_name, product_price, quantity, base_price,
          total_price, product_type, digital_file_key, digital_file_name,
          customer_name, customer_email, customer_phone, customer_address, notes, payment_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [orderId, productId, productName, Number(productPrice), qty, Number(basePrice || amount),
          amount, product.product_type, product.digital_file_key, product.digital_file_name,
          customerName, customerEmail, customerPhone, customerAddress || '', notes || null]
      );
    } else {
      if (orders[0].payment_status !== 'pending') {
        return res.status(409).json({ success: false, error: 'Pesanan ini sudah tidak dapat dibayar.' });
      }
      await pool.execute(
        `UPDATE orders SET product_id = ?, product_name = ?, product_price = ?, quantity = ?, base_price = ?,
          product_type = ?, digital_file_key = ?, digital_file_name = ?,
          total_price = ?, customer_name = ?, customer_email = ?, customer_phone = ?,
          customer_address = ?, notes = ? WHERE id = ?`,
        [productId, productName, Number(productPrice), qty, subtotal, product.product_type,
          product.digital_file_key, product.digital_file_name, amount, customerName,
          customerEmail, customerPhone, customerAddress || '', notes || null, orders[0].id]
      );
    }
    const [[order]] = await pool.execute('SELECT id FROM orders WHERE order_id = ? LIMIT 1', [orderId]);

    const payload = {
      method: process.env.TRIPAY_PAYMENT_METHOD || 'QRIS',
      merchant_ref: orderId,
      amount,
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      order_items: [{ name: productName, price: amount, quantity: 1 }],
      callback_url: process.env.TRIPAY_CALLBACK_URL || undefined,
      return_url: `${(process.env.TRIPAY_RETURN_URL || `${process.env.FRONTEND_URL || 'http://localhost:8081'}/checkout`).replace(/\/$/, '')}/${encodeURIComponent(orderId)}?tripay_return=1`,
      expired_time: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
      signature: createTripaySignature(orderId, amount),
    };
    const tripay = await tripayRequest('/transaction/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const payment = tripay.data;

    await pool.execute(
      `INSERT INTO payment_transactions
        (order_id, gateway, reference, payment_method, amount, checkout_url, status, expired_time, raw_response)
       VALUES (?, 'tripay', ?, ?, ?, ?, ?, ?, ?)`,
      [order.id, payment.reference, payment.payment_method || payload.method, amount,
        payment.checkout_url || null, payment.status || 'UNPAID',
        payment.expired_time ? new Date(payment.expired_time * 1000) : null, JSON.stringify(payment)]
    );

    return res.json({ success: true, data: payment });
  } catch (error) {
    console.error('Tripay create payment failed:', error.message);
    return res.status(502).json({ success: false, error: error.message || 'Gagal membuat pembayaran Tripay.' });
  }
});

router.get('/tripay/status/:orderId', async (req, res) => {
  try {
    let [rows] = await pool.execute(
      `SELECT o.payment_status AS order_status, o.product_type, o.digital_file_name, o.customer_email,
              o.digital_download_token, o.digital_download_expires_at,
              pt.reference, pt.payment_method, pt.amount,
              pt.checkout_url, pt.status, pt.expired_time, pt.id AS transaction_id,
              o.id AS db_order_id, o.quantity, o.product_id
       FROM orders o LEFT JOIN payment_transactions pt ON pt.order_id = o.id AND pt.gateway = 'tripay'
       WHERE o.order_id = ? LIMIT 1`,
      [req.params.orderId]
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Pesanan tidak ditemukan.' });

    const current = rows[0];
    if (current.reference && current.order_status === 'pending' && tripayConfigured()) {
      const detailResult = await tripayRequest(`/transaction/detail?reference=${encodeURIComponent(current.reference)}`);
      const detail = detailResult.data;
      if (detail?.reference === current.reference && detail.merchant_ref === req.params.orderId && Number(detail.amount) === Number(current.amount)) {
        const status = String(detail.status || '').toUpperCase();
        await pool.execute(
          'UPDATE payment_transactions SET status = ?, raw_response = ? WHERE id = ?',
          [status, JSON.stringify(detail), current.transaction_id]
        );
        if (status === 'PAID') {
          const [updated] = await pool.execute(
            `UPDATE orders SET payment_status = 'paid', order_status = 'processing', payment_notification = ?, paid_at = NOW()
             WHERE id = ? AND payment_status <> 'paid'`,
            [JSON.stringify(detail), current.db_order_id]
          );
          if (updated.affectedRows) {
            if (current.product_type !== 'digital') {
              await pool.execute('UPDATE products SET stock = GREATEST(stock - ?, 0) WHERE id = ?', [current.quantity, current.product_id]);
            }
            await prepareDigitalDownload(req.params.orderId);
            await sendPaidOrderInvoice(req.params.orderId);
          }
        } else if (['EXPIRED', 'FAILED'].includes(status)) {
          await pool.execute('UPDATE orders SET payment_status = \'cancelled\' WHERE id = ? AND payment_status = \'pending\'', [current.db_order_id]);
        }
        [rows] = await pool.execute(
          `SELECT o.payment_status AS order_status, o.product_type, o.digital_file_name, o.customer_email,
                  o.digital_download_token, o.digital_download_expires_at,
                  pt.reference, pt.payment_method, pt.amount,
                  pt.checkout_url, pt.status, pt.expired_time
           FROM orders o LEFT JOIN payment_transactions pt ON pt.order_id = o.id AND pt.gateway = 'tripay'
           WHERE o.order_id = ? LIMIT 1`,
          [req.params.orderId]
        );
      }
    }
    const statusData = { ...rows[0] };
    const requestedEmail = String(req.query.email || '').trim().toLowerCase();
    const savedEmail = String(statusData.customer_email || '').trim().toLowerCase();
    const emailMatches = Boolean(requestedEmail && savedEmail && requestedEmail === savedEmail);
    delete statusData.customer_email;
    if (!emailMatches) {
      delete statusData.digital_download_token;
      delete statusData.digital_download_expires_at;
    }
    return res.json({ success: true, data: statusData, paid: statusData.order_status === 'paid' });
  } catch (error) {
    console.error('Tripay payment status failed:', error.message);
    return res.status(500).json({ success: false, error: 'Gagal memeriksa status pembayaran.' });
  }
});

router.post('/tripay/callback', async (req, res) => {
  try {
    if (!verifyTripayCallback(req.rawBody, req.get('X-Callback-Signature'))) {
      return res.status(401).json({ success: false, message: 'Invalid callback signature' });
    }
    if (req.get('X-Callback-Event') !== 'payment_status') {
      return res.status(400).json({ success: false, message: 'Unsupported callback event' });
    }

    const { reference, merchant_ref: merchantRef, status } = req.body || {};
    if (!reference || !merchantRef || !status) return res.status(400).json({ success: false, message: 'Invalid callback payload' });
    const [matches] = await pool.execute(
      `SELECT pt.id AS transaction_id, pt.amount AS expected_amount, o.id AS order_id,
              o.order_id AS merchant_ref, o.payment_status, o.quantity, o.product_id, o.product_type
       FROM payment_transactions pt JOIN orders o ON o.id = pt.order_id
       WHERE pt.reference = ? AND o.order_id = ? AND pt.gateway = 'tripay' LIMIT 1`,
      [reference, merchantRef]
    );
    if (!matches.length) return res.status(404).json({ success: false, message: 'Transaction not found' });
    const transaction = matches[0];
    if (Number(req.body.total_amount) !== Number(transaction.expected_amount)) {
      return res.status(400).json({ success: false, message: 'Amount mismatch' });
    }

    const normalizedStatus = String(status).toUpperCase();
    await pool.execute(
      'UPDATE payment_transactions SET status = ?, raw_response = ? WHERE id = ?',
      [normalizedStatus, JSON.stringify(req.body), transaction.transaction_id]
    );
    if (normalizedStatus === 'PAID' && transaction.payment_status !== 'paid') {
      const [updated] = await pool.execute(
        `UPDATE orders SET payment_status = 'paid', order_status = 'processing', payment_notification = ?, paid_at = NOW()
         WHERE id = ? AND payment_status <> 'paid'`,
        [JSON.stringify(req.body), transaction.order_id]
      );
      if (updated.affectedRows) {
        if (transaction.product_type !== 'digital') {
          await pool.execute('UPDATE products SET stock = GREATEST(stock - ?, 0) WHERE id = ?', [transaction.quantity, transaction.product_id]);
        }
        await prepareDigitalDownload(merchantRef);
        await sendPaidOrderInvoice(merchantRef);
      }
    } else if (['EXPIRED', 'FAILED'].includes(normalizedStatus) && transaction.payment_status !== 'paid') {
      await pool.execute('UPDATE orders SET payment_status = \'cancelled\' WHERE id = ? AND payment_status = \'pending\'', [transaction.order_id]);
    }
    return res.json({ success: true });
  } catch (error) {
    console.error('Tripay callback failed:', error.message);
    return res.status(500).json({ success: false, message: 'Callback processing failed' });
  }
});

export default router;
