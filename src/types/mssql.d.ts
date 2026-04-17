declare module 'mssql' {
  export interface config {
    server: string;
    port?: number;
    user: string;
    password: string;
    database: string;
    options?: {
      encrypt?: boolean;
      trustServerCertificate?: boolean;
      [key: string]: any;
    };
  }

  export interface IResult<T = any> {
    recordset: T[];
    recordsets: T[][];
    rowsAffected: number[];
    [key: string]: any;
  }

  export interface Request {
    input(name: string, type: any, value: any): Request;
    query<T = any>(query: string): Promise<IResult<T>>;
  }

  export interface ConnectionPool {
    request(): Request;
    close(): Promise<void>;
    connect(): Promise<ConnectionPool>;
  }

  export const VarChar: any;

  export function connect(config: config): Promise<ConnectionPool>;

  const sql: {
    connect: typeof connect;
    VarChar: typeof VarChar;
  };

  export default sql;
}

