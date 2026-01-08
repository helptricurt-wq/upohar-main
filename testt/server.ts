
import 'dotenv/config';
import express from 'express';
import { AppState, Order, Product, Expense } from './types.js';
import { INITIAL_PRODUCTS, INITIAL_HERO, INITIAL_FOOTER, INITIAL_HEADER, INITIAL_THEME, INITIAL_HOME_SECTIONS, INITIAL_CATEGORIES, INITIAL_DISCOUNT } from './constants.js';
import { GoogleGenAI } from "@google/genai";

import mysql from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';
import { existsSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const COURIER_API_KEY = process.env.COURIER_API_KEY || 'w5cBsCqaBFDQsKNkb16ZhI5INpOhwkzFomHuE0lHTKuIjNuRb7QlO8aHVCMZ';
const REQUEST_TIMEOUT_MS = Number(process.env.COURIER_TIMEOUT_MS || 10000);

// Check if .env exists and is configured
const envPath = path.join(__dirname, '.env');
const isConfigured = existsSync(envPath);

// MySQL Connection Pool (only if configured)
let pool: mysql.Pool | null = null;
if (isConfigured) {
  pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'upohar_luxe',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });
}

async function getDbState(): Promise<AppState | null> {
  if (!pool) return null;
  try {
    const [rows] = await pool.query('SELECT data FROM app_state ORDER BY id DESC LIMIT 1') as any;
    if (rows.length > 0) {
      const data = rows[0].data;
      return typeof data === 'string' ? JSON.parse(data) : data;
    }
    return null;
  } catch (error) {
    console.error("Database Read Error:", error);
    return null;
  }
}

async function saveDbState(state: AppState) {
  if (!pool) return;
  try {
    await pool.query('INSERT INTO app_state (data) VALUES (?)', [JSON.stringify(state)]);
  } catch (error) {
    console.error("Database Write Error:", error);
  }
}

const app = express();
const PORT = 3001;

// CORS for API (needed when UI served from Apache on a different port)
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

app.use(express.json({ limit: '50mb' }) as any);

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Utility: fetch with timeout to avoid hanging courier requests
async function fetchWithTimeout(input: any, init: any = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(t);
  }
}

let dbState: AppState = {
  products: INITIAL_PRODUCTS,
  categories: INITIAL_CATEGORIES,
  orders: [],
  incompleteOrders: [],
  expenses: [],
  employees: [],
  adminUsers: [{ id: 'master-1', name: 'Master Admin', email: 'admin@upoharluxe.com', role: 'admin', password: 'admin' }],
  customers: [],
  chatSessions: [],
  attendance: [],
  payroll: [],
  blogPosts: [],
  currentUser: null,
  hero: INITIAL_HERO,
  header: INITIAL_HEADER,
  footer: INITIAL_FOOTER,
  theme: INITIAL_THEME,
  homeSections: INITIAL_HOME_SECTIONS,
  tracking: { fbPixelId: '', fbAccessToken: '', fbTestCode: '', gtmId: '', gtmServerUrl: '', tiktokId: '', isEnabled: false },
  steadfast: { apiKey: '', secretKey: '', isEnabled: false },
  pathao: { clientId: '', clientSecret: '', username: '', password: '', storeId: '', isEnabled: false },
  carrybee: { clientId: '', clientSecret: '', clientContext: '', storeId: '', mode: 'sandbox', isEnabled: false },
  discount: INITIAL_DISCOUNT,
  customPages: [],
  navMenus: [],
  customLandings: []
};

// Installation API Routes
app.get('/api/install/requirements', async (_req, res) => {
  try {
    const requirements = {
      node: {
        required: '18.0.0',
        current: process.version,
        status: true // Node is running, so it's available
      },
      mysql: {
        status: false,
        message: ''
      },
      writePermission: {
        status: false,
        message: ''
      }
    };

    // Check MySQL connection (best effort). Uses optional env overrides for hosts with non-default creds.
    const mysqlConfig = {
      host: process.env.INSTALL_DB_HOST || 'localhost',
      user: process.env.INSTALL_DB_USER || 'root',
      password: process.env.INSTALL_DB_PASSWORD || ''
    };

    try {
      const testConnection = await mysql.createConnection(mysqlConfig);
      await testConnection.ping();
      await testConnection.end();
      requirements.mysql.status = true;
      requirements.mysql.message = `MySQL/MariaDB is accessible on ${mysqlConfig.host}`;
    } catch (error: any) {
      // Do not block installation here; the real credentials will be supplied in Step 2.
      requirements.mysql.status = false;
      requirements.mysql.message = error.message || 'Cannot reach MySQL/MariaDB (will re-try during setup)';
    }

    // Check write permissions
    try {
      const testFile = path.join(__dirname, '.write-test');
      await fs.writeFile(testFile, 'test');
      await fs.unlink(testFile);
      requirements.writePermission.status = true;
      requirements.writePermission.message = 'Write permission available';
    } catch (error: any) {
      // Do not block installation; warn but allow progression.
      requirements.writePermission.status = true;
      requirements.writePermission.message = `Write check warning: ${error.message || 'Could not create temp file, continuing.'}`;
    }

    res.json(requirements);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/install/setup', async (req, res) => {
  try {
    const { dbHost, dbUser, dbPassword, dbName, webUrl, adminEmail, adminPassword } = req.body;

    // Validate inputs
    if (!dbHost || !dbUser || !dbName || !webUrl || !adminEmail || !adminPassword) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Create .env file
    const envContent = `PORT=3001
DB_HOST=${dbHost}
DB_USER=${dbUser}
DB_PASSWORD=${dbPassword}
DB_NAME=${dbName}
WEB_URL=${webUrl}
`;

    await fs.writeFile(envPath, envContent, 'utf-8');

    // Initialize database
    const connection = await mysql.createConnection({
      host: dbHost,
      user: dbUser,
      password: dbPassword
    });

    // Create database if not exists
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${dbName}`);
    await connection.changeUser({ database: dbName });

    // Create table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS app_state (
        id INT AUTO_INCREMENT PRIMARY KEY,
        data LONGTEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Insert initial state with admin user
    const initialState = {
      ...dbState,
      adminUsers: [{
        id: 'master-1',
        name: 'Master Admin',
        email: adminEmail,
        role: 'admin',
        password: adminPassword
      }]
    };

    await connection.query('INSERT INTO app_state (data) VALUES (?)', [JSON.stringify(initialState)]);
    await connection.end();

    res.json({ success: true, message: 'Installation completed successfully' });
  } catch (error: any) {
    console.error('Installation Error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/install/status', (req, res) => {
  res.json({ isConfigured });
});

// Regular API Routes
app.get('/api/state', async (req, res) => {
  const savedState = await getDbState();
  if (savedState) {
    dbState = { ...dbState, ...savedState };
  }
  res.json(dbState);
});

app.post('/api/state', async (req, res) => {
  dbState = { ...dbState, ...req.body };
  await saveDbState(dbState);
  res.json({ success: true });
});

app.post('/api/ai/description', async (req, res) => {
  const { productName, category } = req.body;
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Generate a luxury marketing description for a gift called "${productName}" in the "${category}" category. Make it sound premium and elegant. Max 80 words.`,
    });
    res.json({ text: response.text });
  } catch (error) {
    res.status(500).json({ error: "AI Generation Failed" });
  }
});

app.post('/api/courier/check', async (req, res) => {
  const { phone } = req.body;
  console.log("Courier Check API called with phone:", phone);
  try {
    const response = await fetchWithTimeout('https://api.bdcourier.com/courier-check', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${COURIER_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ phone })
    });
    const text = await response.text();
    let result;
    try {
      result = JSON.parse(text);
    } catch (e) {
      console.error("Failed to parse JSON from courier API:", text);
      result = { error: "Invalid JSON from courier API", raw: text };
    }
    console.log("Courier API raw response:", text);
    console.log("Courier API parsed response:", result);
    res.json(result);
  } catch (error) {
    console.error("Courier Check Error:", error);
    res.status(500).json({ error: "Courier Check Failed", details: error?.message || error });
  }
});

// Courier proxy (replacement for legacy PHP proxy). Restricts allowed hosts and supports phone check fallback.
app.post('/api/courier/proxy', async (req, res) => {
  try {
    const { endpoint, method = 'POST', data, headers = {}, phone } = req.body || {};

    // Allowed hosts list to prevent open proxy abuse
    const allowedHosts = ['api.bdcourier.com', 'portal.packzy.com', 'api-hermes.pathao.com'];

    if (endpoint) {
      const parsed = new URL(endpoint);
      if (!allowedHosts.includes(parsed.host)) {
        return res.status(400).json({ error: 'endpoint not allowed' });
      }

      const upstreamHeaders: Record<string, string> = {};
      for (const [k, v] of Object.entries(headers)) {
        upstreamHeaders[k] = String(v);
      }

      // If data is object, send JSON unless caller set Content-Type
      let body: any = undefined;
      if (data !== undefined && data !== null) {
        if (typeof data === 'object') {
          body = JSON.stringify(data);
          const hasContentType = Object.keys(upstreamHeaders).some(h => h.toLowerCase() === 'content-type');
          if (!hasContentType) upstreamHeaders['Content-Type'] = 'application/json';
        } else {
          body = String(data);
        }
      }

      const upstream = await fetchWithTimeout(endpoint, {
        method,
        headers: upstreamHeaders,
        body,
      });

      const text = await upstream.text();
      const status = upstream.status || 200;
      try {
        const json = JSON.parse(text);
        return res.status(status).json(json);
      } catch {
        return res.status(status).json({ result: text });
      }
    }

    // Legacy single-number courier check fallback
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    if (!cleanPhone) {
      return res.status(400).json({ error: 'phone is required' });
    }

    const upstream = await fetchWithTimeout('https://api.bdcourier.com/courier-check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${COURIER_API_KEY}`
      },
      body: JSON.stringify({ phone: cleanPhone }),
    });

    const text = await upstream.text();
    const status = upstream.status || 200;
    try {
      const json = JSON.parse(text);
      return res.status(status).json(json);
    } catch {
      return res.status(status).json({ result: text });
    }
  } catch (error: any) {
    console.error("Courier Proxy Error:", error);
    res.status(502).json({ error: 'upstream request failed', detail: error.message });
  }
});

app.post('/api/courier/dispatch', async (req, res) => {
  const { courier, order, config } = req.body;

  try {
    if (!config.isEnabled) throw new Error(`${courier} is not enabled.`);

    if (courier === 'steadfast') {
      const response = await fetch('https://portal.packzy.com/api/v1/create_order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Api-Key': config.apiKey,
          'Secret-Key': config.secretKey
        },
        body: JSON.stringify({
          invoice: order.id,
          recipient_name: order.customerName,
          recipient_phone: order.customerPhone,
          recipient_address: order.shippingAddress,
          cod_amount: order.total,
          note: 'Handle with care'
        })
      });

      const data = await response.json();

      if (data.status === 200) {
        res.json({
          success: true,
          tracking_code: data.consignment.tracking_code,
          message: "Dispatched successfully via Steadfast API"
        });
      } else {
        // Steadfast sometimes returns errors in a different format or as 200 with error message? 
        // Docs say 200 for success. If status is not 200, throw error.
        throw new Error(data.message || `Steadfast Error: ${JSON.stringify(data)}`);
      }

    } else if (courier === 'pathao') {
      // 1. Authenticate to get Access Token
      const authResponse = await fetch('https://api-hermes.pathao.com/aladdin/api/v1/issue-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          username: config.username,
          password: config.password,
          grant_type: 'password'
        })
      });

      const authData = await authResponse.json();

      if (!authData.access_token) {
        throw new Error(authData.message || "Pathao Authentication Failed. Check credentials.");
      }

      const accessToken = authData.access_token;

      // 2. Create Order
      const orderResponse = await fetch('https://api-hermes.pathao.com/aladdin/api/v1/orders', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          store_id: Number(config.storeId), // Ensure storeId is a number
          merchant_order_id: order.id,
          recipient_name: order.customerName,
          recipient_phone: order.customerPhone,
          recipient_address: order.shippingAddress,
          recipient_city: 1, // Defaulting to Dhaka for now, ideally strictly mapped
          recipient_zone: 1, // Defaulting to Dhaka, ideally should be mapped from address
          delivery_type: 48, // Standard Delivery
          item_type: 1, // Parcel
          special_instruction: 'Handle with care',
          item_quantity: 1,
          item_weight: 0.5,
          amount_to_collect: order.total,
          // For Pathao, amount_to_collect is the COD amount
        })
      });

      const orderData = await orderResponse.json();

      if (orderData.code === 200 || (orderData.data && orderData.data.consignment_id)) {
        res.json({
          success: true,
          tracking_code: orderData.data.consignment_id,
          message: "Dispatched successfully via Pathao API"
        });
      } else {
        throw new Error(orderData.message || JSON.stringify(orderData.errors) || "Pathao Order Creation Failed");
      }

    } else if (courier === 'carrybee') {
      const baseUrl = config.mode === 'production'
        ? 'https://developers.carrybee.com'
        : 'https://stage-sandbox.carrybee.com';

      const payload = {
        store_id: config.storeId,
        merchant_order_id: order.id,
        delivery_type: 1, // Normal
        product_type: 1, // Parcel
        recipient_name: order.customerName,
        recipient_phone: order.customerPhone,
        recipient_address: order.shippingAddress,
        city_id: 1, // Defaulting for now
        zone_id: 1, // Defaulting for now
        item_weight: 500, // Default 500g
        collectable_amount: Math.round(order.total)
      };

      const response = await fetch(`${baseUrl}/api/v2/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Client-ID': config.clientId,
          'Client-Secret': config.clientSecret,
          'Client-Context': config.clientContext
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (data.error === false || (data.data && data.data.order && data.data.order.consignment_id)) {
        res.json({
          success: true,
          tracking_code: data.data.order.consignment_id,
          message: "Dispatched successfully via Carrybee API"
        });
      } else {
        console.error("Carrybee Dispatch Failed. Payload:", JSON.stringify(payload, null, 2));
        console.error("Carrybee API Error Full Response:", JSON.stringify(data, null, 2));
        const errMsg = data.message || "Carrybee dispatch failed";
        const errDetails = data.causes ? `: ${JSON.stringify(data.causes)}` : "";
        throw new Error(`${errMsg}${errDetails}`);
      }

    } else {
      // Fallback or other couriers (Pathao logic can be added here)
      res.json({
        success: true,
        tracking_code: `${courier.toUpperCase()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
        message: "Dispatched successfully via Node.js Gateway (Mock)"
      });
    }

  } catch (error: any) {
    console.error("Dispatch Error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// Installer guard: if not configured, redirect everything (except /api and /install) to installer BEFORE static
app.use((req, res, next) => {
  if (!isConfigured && !req.path.startsWith('/api') && req.path !== '/install') {
    return res.redirect('/install');
  }
  next();
});

// Serve installer
app.get('/install', (_req, res) => {
  res.sendFile(path.join(__dirname, 'install.html'));
});

// Serve Static Files (Production)
app.use(express.static(path.join(__dirname, 'dist')));

// SPA fallback
app.get(/.*/, (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => console.log(`🚀 Upohar Luxe Server running on port ${PORT}`));
