import express from 'express';
import { pool } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get setting by key (public for QRIS)
router.get('/:key', async (req, res) => {
  try {
    const { key } = req.params;
    
    const [rows] = await pool.execute(
      'SELECT setting_value FROM settings WHERE setting_key = ?',
      [key]
    );

    if (rows.length === 0) {
      return res.json({ value: null });
    }

    res.json({ value: rows[0].setting_value });
  } catch (error) {
    console.error('Get setting error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update setting (admin only)
router.put('/:key', authenticateToken, async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;

    // Check if setting exists
    const [existing] = await pool.execute(
      'SELECT id FROM settings WHERE setting_key = ?',
      [key]
    );

    if (existing.length > 0) {
      // Update existing setting
      await pool.execute(
        'UPDATE settings SET setting_value = ? WHERE setting_key = ?',
        [value, key]
      );
    } else {
      // Create new setting
      await pool.execute(
        'INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)',
        [key, value]
      );
    }

    res.json({ message: 'Setting berhasil diupdate' });
  } catch (error) {
    console.error('Update setting error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all settings (admin only)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT setting_key, setting_value FROM settings ORDER BY setting_key'
    );

    const settings = {};
    rows.forEach(row => {
      settings[row.setting_key] = row.setting_value;
    });

    res.json(settings);
  } catch (error) {
    console.error('Get all settings error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;