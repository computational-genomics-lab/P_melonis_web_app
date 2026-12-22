// Fetch all rows of a table (the UI uses table=organism).
//
// The old version called pool.getConnection() at import time and never
// released that connection (one leaked connection per module load), and put
// `table` straight into the SQL text.
import pool from './database';
import { knownTable, query, sendError } from '../../lib/server/http';

export default async function handler(req, res) {
  try {
    const table = await knownTable(pool, req.query.table);
    const results = await query(pool, 'SELECT * FROM ??', [table]);
    res.status(200).json(results);
  } catch (error) {
    sendError(res, error, 'database query');
  }
}
