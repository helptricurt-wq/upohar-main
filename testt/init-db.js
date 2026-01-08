import mysql from 'mysql2/promise';

async function init() {
  console.log('Connecting to MySQL...');
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '', // Default XAMPP password
    });

    console.log('Connected. Creating database...');
    await connection.query(`CREATE DATABASE IF NOT EXISTS upohar_luxe`);
    
    console.log('Switching to database...');
    await connection.changeUser({ database: 'upohar_luxe' });

    console.log('Creating table...');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS app_state (
        id INT AUTO_INCREMENT PRIMARY KEY,
        data JSON,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    
    console.log('Setup complete.');
    await connection.end();
  } catch (error) {
    console.error('Database setup failed:', error);
    process.exit(1);
  }
}

init();
