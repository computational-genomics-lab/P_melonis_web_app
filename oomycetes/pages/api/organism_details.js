import pool from './database';
import { intParam, knownTable, query, sendError } from '../../lib/server/http';

export default async function handler(req, res) {
  try {
    const table = await knownTable(pool, req.query.table);
    const id = intParam(req.query.id, 'id');
    const type = intParam(req.query.type, 'type');
    const data = await query(
      pool,
      'SELECT na_sequence_ID, sequence_type_ID, description, taxon_id, length, a_count, t_count, g_count, c_count FROM ?? WHERE taxon_ID = ? AND sequence_type_ID = ?',
      [table, id, type]
    );
    res.status(200).json({ data });
  } catch (error) {
    sendError(res, error, 'organism details');
  }
}
