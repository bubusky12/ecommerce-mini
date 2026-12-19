import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get variants for a product
router.get('/product/:productId', async (req, res) => {
  try {
    const [variants] = await pool.execute(
      'SELECT * FROM product_variants WHERE product_id = ? ORDER BY variant_name',
      [req.params.productId]
    );

    res.json({
      success: true,
      data: variants
    });
  } catch (error) {
    console.error('Get variants error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create or update variants for a product (admin only)
router.post('/product/:productId', authenticateToken, async (req, res) => {
  try {
    const { variants } = req.body; // Array of { variant_name, stock }
    const productId = req.params.productId;

    if (!Array.isArray(variants)) {
      return res.status(400).json({ error: 'Variants must be an array' });
    }

    // Delete existing variants
    await pool.execute(
      'DELETE FROM product_variants WHERE product_id = ?',
      [productId]
    );

    // Insert new variants
    if (variants.length > 0) {
      const values = variants.map(v => [productId, v.variant_name, v.stock || 0]);
      await pool.query(
        'INSERT INTO product_variants (product_id, variant_name, stock) VALUES ?',
        [values]
      );
    }

    // Update total stock in products table
    const totalStock = variants.reduce((sum, v) => sum + (v.stock || 0), 0);
    await pool.execute(
      'UPDATE products SET stock = ? WHERE id = ?',
      [totalStock, productId]
    );

    res.json({
      success: true,
      message: 'Variants updated successfully'
    });
  } catch (error) {
    console.error('Update variants error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update variant stock (when order is paid)
router.put('/:variantId/stock', async (req, res) => {
  try {
    const { quantity } = req.body;
    const variantId = req.params.variantId;

    await pool.execute(
      'UPDATE product_variants SET stock = stock - ? WHERE id = ? AND stock >= ?',
      [quantity, variantId, quantity]
    );

    res.json({
      success: true,
      message: 'Variant stock updated'
    });
  } catch (error) {
    console.error('Update variant stock error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
