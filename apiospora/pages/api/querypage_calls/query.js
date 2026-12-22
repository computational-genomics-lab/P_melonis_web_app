// All rows of an annotation table (signalP, TMHMM, PSORT, PFAM, ...) for one organism.
//
// `slug` used to be appended to the SQL verbatim. Every caller in the UI sends
// an empty slug, so a non-empty one is now refused instead of executed.
import pool from '../database';
import { BadRequest, intParam, knownTable, query, sendError } from '../../../lib/server/http';

export default async function handler(req, res) {
  try {
    if (req.query.slug) throw new BadRequest('slug is not supported');
    const table = await knownTable(pool, req.query.table);
    const id = intParam(req.query.id, 'id');
    const data = await query(pool, 'SELECT * FROM ?? WHERE taxon_ID = ?', [table, id]);
    res.status(200).json({ data });
  } catch (error) {
    sendError(res, error, 'query');
  }
}
