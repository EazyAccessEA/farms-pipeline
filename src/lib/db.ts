import { Pool } from "pg";

// Pipeline uses write-enabled connection
const connectionString = process.env.DATABASE_WRITE_URL!;
export const pool = new Pool({ connectionString, max: 2 });
