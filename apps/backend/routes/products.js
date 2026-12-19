import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const digitalFilesDir = path.resolve(__dirname, '../private/digital');
const safeDigitalFileKey = (key) => typeof key === 'string' && /^[a-f0-9-]{36}(?:\.[a-z0-9]{1,10})?$/i.test(key);
const digitalFileExists = (key) => safeDigitalFileKey(key) && fs.existsSync(path.join(digitalFilesDir, key));
const publicProductFields = `id, name, price, original_price, image, description, category, stock,
  product_type, digital_file_name, (digital_file_key IS NOT NULL) AS has_digital_file,
  flash_sale_active, flash_sale_price, flash_sale_start, flash_sale_end, flash_sale_stock,
  created_at, updated_at`;

// Get all products (public)
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT ${publicProductFields} FROM products ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single product (public)
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT ${publicProductFields} FROM products WHERE id = ?`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Produk tidak ditemukan' });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create product (admin only)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { name, price, original_price, image, description, category, stock, product_type, digital_file_key, digital_file_name } = req.body;
    const productType = product_type === 'digital' ? 'digital' : 'physical';

    if (!name || !price || !category) {
      return res.status(400).json({ error: 'Nama, harga, dan kategori wajib diisi' });
    }
    if (productType === 'digital' && (!digitalFileExists(digital_file_key) || !digital_file_name)) {
      return res.status(400).json({ error: 'Upload file digital yang valid terlebih dahulu' });
    }

    const [result] = await pool.execute(
      `INSERT INTO products (name, price, original_price, image, description, category, stock,
        product_type, digital_file_key, digital_file_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, price, original_price || null, image || null, description || '', category,
        productType === 'digital' ? 999999 : (stock || 0), productType,
        productType === 'digital' ? digital_file_key : null,
        productType === 'digital' ? digital_file_name : null]
    );

    res.status(201).json({
      message: 'Produk berhasil ditambahkan',
      id: result.insertId
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update product (admin only)
router.put('/:id', authenticateToken, async (req, res) => {
  const maxRetries = 3;
  let lastError;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const { name, price, original_price, image, description, category, stock, product_type, digital_file_key, digital_file_name } = req.body;
      const productId = req.params.id;
      const productType = product_type === 'digital' ? 'digital' : 'physical';

      if (!name || !price || !category) {
        return res.status(400).json({ error: 'Nama, harga, dan kategori wajib diisi' });
      }

      const [existingProducts] = await pool.execute(
        'SELECT digital_file_key, digital_file_name FROM products WHERE id = ?',
        [productId]
      );
      if (!existingProducts.length) return res.status(404).json({ error: 'Produk tidak ditemukan' });
      const existingProduct = existingProducts[0];
      const finalDigitalFileKey = digital_file_key || existingProduct.digital_file_key;
      const finalDigitalFileName = digital_file_name || existingProduct.digital_file_name;
      if (productType === 'digital' && (!digitalFileExists(finalDigitalFileKey) || !finalDigitalFileName)) {
        return res.status(400).json({ error: 'Upload file digital yang valid terlebih dahulu' });
      }

      const [result] = await pool.execute(
        `UPDATE products SET name = ?, price = ?, original_price = ?, image = ?, description = ?, category = ?,
          stock = ?, product_type = ?, digital_file_key = ?, digital_file_name = ? WHERE id = ?`,
        [name, price, original_price || null, image || null, description || '', category,
          productType === 'digital' ? 999999 : (stock || 0), productType,
          productType === 'digital' ? finalDigitalFileKey : null,
          productType === 'digital' ? finalDigitalFileName : null, productId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Produk tidak ditemukan' });
      }

      console.log(`✅ Product ${productId} updated successfully`);
      return res.json({ message: 'Produk berhasil diupdate' });
      
    } catch (error) {
      lastError = error;
      
      // If lock timeout, retry
      if (error.code === 'ER_LOCK_WAIT_TIMEOUT' && attempt < maxRetries) {
        console.log(`⚠️  Lock timeout on attempt ${attempt}, retrying...`);
        // Wait a bit before retry
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
        continue;
      }
      
      // If not lock timeout or max retries reached, throw error
      console.error('Update product error:', error);
      break;
    }
  }

  // If we get here, all retries failed
  return res.status(500).json({ 
    error: lastError?.code === 'ER_LOCK_WAIT_TIMEOUT' 
      ? 'Database sedang sibuk, silakan coba lagi' 
      : 'Server error' 
  });
});

// Delete product (admin only)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const [result] = await pool.execute(
      'DELETE FROM products WHERE id = ?',
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Produk tidak ditemukan' });
    }

    res.json({ message: 'Produk berhasil dihapus' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update flash sale settings (admin only)
router.put('/:id/flash-sale', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      flash_sale_active, 
      flash_sale_price, 
      flash_sale_start, 
      flash_sale_end, 
      flash_sale_stock 
    } = req.body;

    // Validasi
    if (flash_sale_active) {
      if (!flash_sale_price || !flash_sale_start || !flash_sale_end || !flash_sale_stock) {
        return res.status(400).json({ 
          error: 'Semua field flash sale harus diisi saat mengaktifkan' 
        });
      }

      // Validasi tanggal
      const start = new Date(flash_sale_start);
      const end = new Date(flash_sale_end);
      
      if (start >= end) {
        return res.status(400).json({ 
          error: 'Tanggal berakhir harus setelah tanggal mulai' 
        });
      }
    }

    await pool.execute(
      `UPDATE products 
       SET flash_sale_active = ?, 
           flash_sale_price = ?, 
           flash_sale_start = ?, 
           flash_sale_end = ?, 
           flash_sale_stock = ?
       WHERE id = ?`,
      [
        flash_sale_active ? 1 : 0,
        flash_sale_price || null,
        flash_sale_start || null,
        flash_sale_end || null,
        flash_sale_stock || null,
        id
      ]
    );

    console.log(`✅ Flash sale ${flash_sale_active ? 'activated' : 'deactivated'} for product ${id}`);

    res.json({ 
      success: true,
      message: flash_sale_active ? 'Flash sale diaktifkan' : 'Flash sale dinonaktifkan' 
    });

  } catch (error) {
    console.error('Update flash sale error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get active flash sales (public)
router.get('/flash-sales/active', async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT ${publicProductFields} FROM products 
       WHERE flash_sale_active = 1 
       AND flash_sale_start <= NOW() 
       AND flash_sale_end > NOW()
       AND flash_sale_stock > 0
       ORDER BY flash_sale_end ASC`
    );
    
    res.json(rows);
  } catch (error) {
    console.error('Get active flash sales error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
