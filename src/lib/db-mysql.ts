import mysql from "mysql2/promise";

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || "192.168.1.209",
  user: process.env.MYSQL_USER || "root",
  password: process.env.MYSQL_PASSWORD || "Pakistan92",
  database: process.env.MYSQL_DATABASE || "callback2",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export default pool;

