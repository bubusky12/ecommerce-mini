import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';
import { sendPaidOrderInvoice } from '../services/invoice-email.js';
import { prepareDigitalDownload } from '../services/digital-delivery.js';

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const digitalFilesDir = path.resolve(__dirname, '../private/digital');

// Create order (called when customer submits form)
router.post('/', async (req, res) => {
  try {
    const {
      orderId,
      productId,
      productName,
      productPrice,
      quantity,
      basePrice,
      totalPrice,
      customerName,
      customerEmail,
      customerPhone,
      customerAddress,
      notes
    } = req.body;

    // Validate required fields
    if (!orderId || !productId || !productName || !quantity || !customerName || !customerPhone) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }

    // Check if order already exists
    const [existing] = await pool.execute(
      'SELECT id FROM orders WHERE order_id = ?',
      [orderId]
    );

    if (existing.length > 0) {
      return res.json({
        success: true,
        message: 'Order already exists',
        orderId: orderId
      });
    }

    const [products] = await pool.execute(
      'SELECT product_type, digital_file_key, digital_file_name FROM products WHERE id = ? LIMIT 1',
      [productId]
    );
    if (!products.length) return res.status(404).json({ success: false, error: 'Product not found' });
    const product = products[0];
    if (product.product_type !== 'digital' && !customerAddress) {
      return res.status(400).json({ success: false, error: 'Address is required for physical products' });
    }
    if (product.product_type === 'digital' && !customerEmail) {
      return res.status(400).json({ success: false, error: 'Email is required for digital products' });
    }
    if (product.product_type === 'digital' && !product.digital_file_key) {
      return res.status(409).json({ success: false, error: 'Digital product file is missing' });
    }

    // Insert order with the exact checkout amount.
    await pool.execute(
      `INSERT INTO orders (
        order_id, product_id, product_name, product_price, quantity, 
        base_price, total_price, product_type, digital_file_key, digital_file_name,
        customer_name, customer_email, customer_phone, customer_address, notes, payment_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        orderId, productId, productName, productPrice, quantity,
        basePrice || totalPrice, totalPrice,
        product.product_type, product.digital_file_key, product.digital_file_name,
        customerName, customerEmail || null, customerPhone, customerAddress || '', notes || null
      ]
    );

    console.log(`📝 Order created: ${orderId} (Total: ${totalPrice})`);

    return res.json({
      success: true,
      message: 'Order created successfully',
      orderId: orderId
    });

  } catch (error) {
    console.error('Error creating order:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to create order'
    });
  }
});

// Get all orders (admin only)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status, limit = 50, offset = 0 } = req.query;

    let query = 'SELECT * FROM orders';
    const params = [];

    if (status) {
      query += ' WHERE payment_status = ?';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const [orders] = await pool.execute(query, params);

    return res.json({
      success: true,
      data: orders,
      count: orders.length
    });

  } catch (error) {
    console.error('Error fetching orders:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch orders'
    });
  }
});

// Download is granted only by an unguessable token for a paid, unexpired order.
router.get('/digital-download/:token', async (req, res) => {
  try {
    const { token } = req.params;
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(404).json({ success: false, error: 'Tautan download tidak valid atau sudah kedaluwarsa.' });
    }

    const [orders] = await pool.execute(
      `SELECT digital_file_key, digital_file_name
       FROM orders
       WHERE digital_download_token = ? AND payment_status = 'paid'
         AND digital_download_expires_at > NOW() AND product_type = 'digital'
       LIMIT 1`,
      [token]
    );
    if (!orders.length || !orders[0].digital_file_key) {
      return res.status(404).json({ success: false, error: 'Tautan download tidak valid atau sudah kedaluwarsa.' });
    }

    const fileKey = orders[0].digital_file_key;
    if (!/^[a-f0-9-]{36}(?:\.[a-z0-9]{1,10})?$/i.test(fileKey)) {
      return res.status(404).json({ success: false, error: 'File tidak ditemukan.' });
    }
    const filePath = path.resolve(digitalFilesDir, fileKey);
    if (!filePath.startsWith(`${digitalFilesDir}${path.sep}`) || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: 'File tidak ditemukan.' });
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.download(filePath, orders[0].digital_file_name || path.basename(filePath), (error) => {
      if (error && !res.headersSent) res.status(500).json({ success: false, error: 'Gagal mengunduh file.' });
    });
  } catch (error) {
    console.error('Digital download error:', error);
    return res.status(500).json({ success: false, error: 'Gagal mengunduh file.' });
  }
});

// Get order by ID
router.get('/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;

    const [orders] = await pool.execute(
      `SELECT order_id, product_id, product_name, product_price, quantity, total_price, base_price,
              customer_name, customer_email, customer_phone, customer_address, notes,
              payment_status, order_status, tracking_number, paid_at, shipped_at, delivered_at,
              created_at, updated_at, product_type, digital_file_name
       FROM orders WHERE order_id = ?`,
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }

    return res.json({
      success: true,
      data: orders[0]
    });

  } catch (error) {
    console.error('Error fetching order:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch order'
    });
  }
});

// Track order (public - no auth required)
router.post('/track', async (req, res) => {
  try {
    const { orderId, phone } = req.body;

    if (!orderId || !phone) {
      return res.status(400).json({
        success: false,
        error: 'Order ID and phone number are required'
      });
    }

    // Clean phone number (remove spaces, dashes, etc)
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');

    const [orders] = await pool.execute(
      `SELECT order_id, product_name, product_price, quantity, total_price,
              customer_name, customer_phone, customer_address, notes,
              payment_status, order_status, tracking_number, paid_at, shipped_at, delivered_at,
              created_at, updated_at, product_type, digital_file_name
       FROM orders WHERE order_id = ? AND customer_phone LIKE ?`,
      [orderId, `%${cleanPhone.slice(-10)}`] // Match last 10 digits
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Order not found or phone number does not match'
      });
    }

    return res.json({
      success: true,
      data: orders[0]
    });

  } catch (error) {
    console.error('Error tracking order:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to track order'
    });
  }
});

// Get order statistics (admin only)
router.get('/stats/summary', authenticateToken, async (req, res) => {
  try {
    // Total orders
    const [totalResult] = await pool.execute(
      'SELECT COUNT(*) as total FROM orders'
    );

    // Paid orders
    const [paidResult] = await pool.execute(
      'SELECT COUNT(*) as total FROM orders WHERE payment_status = "paid"'
    );

    // Pending orders
    const [pendingResult] = await pool.execute(
      'SELECT COUNT(*) as total FROM orders WHERE payment_status = "pending"'
    );

    // Total revenue
    const [revenueResult] = await pool.execute(
      'SELECT SUM(total_price) as total FROM orders WHERE payment_status = "paid"'
    );

    // Today's orders
    const [todayResult] = await pool.execute(
      'SELECT COUNT(*) as total FROM orders WHERE DATE(created_at) = CURDATE()'
    );

    return res.json({
      success: true,
      data: {
        totalOrders: totalResult[0].total,
        paidOrders: paidResult[0].total,
        pendingOrders: pendingResult[0].total,
        totalRevenue: revenueResult[0].total || 0,
        todayOrders: todayResult[0].total
      }
    });

  } catch (error) {
    console.error('Error fetching order stats:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch order statistics'
    });
  }
});

// Update order status (admin only)
router.put('/:orderId/status', authenticateToken, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status, trackingNumber } = req.body;

    if (!['pending', 'paid', 'cancelled'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid status'
      });
    }

    // Get order details before update
    const [orders] = await pool.execute(
      'SELECT * FROM orders WHERE order_id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }

    const order = orders[0];
    const wasUnpaid = order.payment_status !== 'paid';

    // Update payment status
    if (status === 'paid') {
      const [updated] = await pool.execute(
        'UPDATE orders SET payment_status = ?, order_status = ?, paid_at = NOW() WHERE order_id = ? AND payment_status <> \'paid\'',
        [status, 'processing', orderId]
      );
      
      // Reduce stock if newly paid
      if (wasUnpaid && updated.affectedRows) {
        if (order.product_type !== 'digital') {
          await pool.execute(
            'UPDATE products SET stock = GREATEST(stock - ?, 0) WHERE id = ?',
            [order.quantity, order.product_id]
          );
        }
        await prepareDigitalDownload(orderId);
        await sendPaidOrderInvoice(orderId);
        console.log(`✅ Stock reduced for product ${order.product_id}`);
      }

    } else {
      await pool.execute(
        'UPDATE orders SET payment_status = ? WHERE order_id = ?',
        [status, orderId]
      );

    }

    return res.json({
      success: true,
      message: 'Order status updated'
    });

  } catch (error) {
    console.error('Error updating order status:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to update order status'
    });
  }
});

// Update order shipping status (admin only)
router.put('/:orderId/shipping', authenticateToken, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { orderStatus, trackingNumber } = req.body;

    if (!['pending', 'processing', 'shipped', 'delivered', 'cancelled'].includes(orderStatus)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid order status'
      });
    }

    // Get order details before update
    const [orders] = await pool.execute(
      'SELECT * FROM orders WHERE order_id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }

    const order = orders[0];

    let updateFields = 'order_status = ?';
    let updateValues = [orderStatus];

    // Set timestamps based on status
    if (orderStatus === 'shipped' && trackingNumber) {
      updateFields += ', tracking_number = ?, shipped_at = NOW()';
      updateValues.push(trackingNumber);
    } else if (orderStatus === 'delivered') {
      updateFields += ', delivered_at = NOW()';
    }

    updateValues.push(orderId);

    await pool.execute(
      `UPDATE orders SET ${updateFields} WHERE order_id = ?`,
      updateValues
    );

    return res.json({
      success: true,
      message: 'Shipping status updated'
    });

  } catch (error) {
    console.error('Error updating shipping status:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to update shipping status'
    });
  }
});

export default router;
