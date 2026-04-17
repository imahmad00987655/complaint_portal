import sql from "mssql";

const sqlConfig = {
  server: process.env.SQLSERVER_HOST || "192.168.1.6",
  port: parseInt(process.env.SQLSERVER_PORT || "1433"),
  user: process.env.SQLSERVER_USER || "Rizwan",
  password: process.env.SQLSERVER_PASSWORD || "cs786",
  database: process.env.SQLSERVER_DATABASE || "Rizwan",
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

export async function connectSQLServer() {
  try {
    const pool = await sql.connect(sqlConfig);
    return pool;
  } catch (error) {
    console.error("SQL Server connection error:", error);
    throw error;
  }
}

export { sql };

