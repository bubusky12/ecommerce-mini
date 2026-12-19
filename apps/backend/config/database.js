import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const dbConfig = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // Add timeout settings
  connectTimeout: 60000, // 60 seconds
  acquireTimeout: 60000,
  timeout: 60000
};

export const pool = mysql.createPool(dbConfig);

// Test connection
export const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Database connected successfully');
    connection.release();
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
  }
};

// Initialize database tables
export const initDatabase = async () => {
  try {
    // Create admin table
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS admins (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create products table
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        price DECIMAL(10,2) NOT NULL,
        original_price DECIMAL(10,2) NULL,
        image VARCHAR(255) NULL,
        description TEXT,
        category VARCHAR(100) NOT NULL,
        stock INT DEFAULT 0,
        product_type ENUM('physical', 'digital') NOT NULL DEFAULT 'physical',
        digital_file_key VARCHAR(255) NULL,
        digital_file_name VARCHAR(255) NULL,
        flash_sale_active BOOLEAN DEFAULT FALSE,
        flash_sale_price DECIMAL(10,2) NULL,
        flash_sale_start DATETIME NULL,
        flash_sale_end DATETIME NULL,
        flash_sale_stock INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Create settings table for QRIS and other settings
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        setting_key VARCHAR(100) UNIQUE NOT NULL,
        setting_value TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Create orders table
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id VARCHAR(100) UNIQUE NOT NULL,
        product_id INT NOT NULL,
        product_name VARCHAR(255) NOT NULL,
        product_price DECIMAL(10,2) NOT NULL,
        quantity INT NOT NULL,
        total_price DECIMAL(10,2) NOT NULL,
        base_price DECIMAL(10,2) NULL,
        product_type ENUM('physical', 'digital') NOT NULL DEFAULT 'physical',
        digital_file_key VARCHAR(255) NULL,
        digital_file_name VARCHAR(255) NULL,
        digital_download_token CHAR(64) NULL,
        digital_download_expires_at DATETIME NULL,
        customer_name VARCHAR(255) NOT NULL,
        customer_email VARCHAR(255) NULL,
        customer_phone VARCHAR(20) NOT NULL,
        customer_address TEXT NOT NULL,
        notes TEXT NULL,
        payment_status ENUM('pending', 'paid', 'cancelled') DEFAULT 'pending',
        order_status ENUM('pending', 'processing', 'shipped', 'delivered', 'cancelled') DEFAULT 'pending',
        tracking_number VARCHAR(100) NULL,
        payment_notification JSON NULL,
        paid_at TIMESTAMP NULL,
        shipped_at TIMESTAMP NULL,
        delivered_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_product_id (product_id),
        INDEX idx_payment_status (payment_status),
        INDEX idx_order_id (order_id),
        INDEX idx_customer_phone (customer_phone)
      )
    `);

    // Add checkout fields to existing orders tables created before the Tripay flow.
    const orderMigrations = [
      ['base_price', 'DECIMAL(10,2) NULL AFTER total_price'],
      ['customer_email', 'VARCHAR(255) NULL AFTER customer_name'],
      ['product_type', "ENUM('physical', 'digital') NOT NULL DEFAULT 'physical' AFTER base_price"],
      ['digital_file_key', 'VARCHAR(255) NULL AFTER product_type'],
      ['digital_file_name', 'VARCHAR(255) NULL AFTER digital_file_key'],
      ['digital_download_token', 'CHAR(64) NULL AFTER digital_file_name'],
      ['digital_download_expires_at', 'DATETIME NULL AFTER digital_download_token'],
    ];
    const [existingOrderColumns] = await pool.execute('SHOW COLUMNS FROM orders');
    const existingOrderColumnNames = new Set(existingOrderColumns.map((column) => column.Field));
    for (const [column, definition] of orderMigrations) {
      if (!existingOrderColumnNames.has(column)) {
        await pool.execute(`ALTER TABLE orders ADD COLUMN ${column} ${definition}`);
      }
    }

    const [existingProductColumns] = await pool.execute('SHOW COLUMNS FROM products');
    const existingProductColumnNames = new Set(existingProductColumns.map((column) => column.Field));
    const productMigrations = [
      ['flash_sale_active', 'BOOLEAN DEFAULT FALSE AFTER stock'],
      ['flash_sale_price', 'DECIMAL(10,2) NULL AFTER flash_sale_active'],
      ['flash_sale_start', 'DATETIME NULL AFTER flash_sale_price'],
      ['flash_sale_end', 'DATETIME NULL AFTER flash_sale_start'],
      ['flash_sale_stock', 'INT NULL AFTER flash_sale_end'],
      ['product_type', "ENUM('physical', 'digital') NOT NULL DEFAULT 'physical' AFTER stock"],
      ['digital_file_key', 'VARCHAR(255) NULL AFTER product_type'],
      ['digital_file_name', 'VARCHAR(255) NULL AFTER digital_file_key'],
    ];
    for (const [column, definition] of productMigrations) {
      if (!existingProductColumnNames.has(column)) {
        await pool.execute(`ALTER TABLE products ADD COLUMN ${column} ${definition}`);
      }
    }

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS payment_transactions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT NOT NULL,
        gateway VARCHAR(30) NOT NULL,
        reference VARCHAR(100) NOT NULL UNIQUE,
        payment_method VARCHAR(50) NOT NULL,
        amount BIGINT NOT NULL,
        checkout_url TEXT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'UNPAID',
        expired_time DATETIME NULL,
        raw_response JSON NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_order_gateway (order_id, gateway),
        INDEX idx_gateway_status (gateway, status),
        CONSTRAINT fk_payment_transactions_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
      )
    `);

    // Create product_variants table for sizes/variants
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS product_variants (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        variant_name VARCHAR(50) NOT NULL,
        stock INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_product_id (product_id),
        UNIQUE KEY unique_product_variant (product_id, variant_name)
      )
    `);

    console.log('✅ Database tables initialized');
  } catch (error) {
    console.error('❌ Database initialization failed:', error.message);
  }
};
