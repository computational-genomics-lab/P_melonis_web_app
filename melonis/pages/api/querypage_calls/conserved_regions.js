// Regions of other organisms aligned to <scaffold>:<start>-<end> of organism <id>.
// All request values are bound as parameters (they used to be spliced into the SQL),
// and a malformed location now returns 400 instead of throwing.
import pool from "../database";
import { BadRequest, intParam, query, sendError } from "../../../lib/server/http";

export default async function handler(req, res) {
  try {
    const { location, id } = req.query;
    const match = typeof location === 'string' && location.match(/^([^:]{1,200}):(\d+)-(\d+)$/);
    if (!match) throw new BadRequest('location must look like scaffold:start-end');
    const scaffold = match[1];
    const start = intParam(match[2], 'start');
    const end = intParam(match[3], 'end');
    const taxonId = intParam(id, 'id');

    const query1 = `SELECT en.na_sequence_id, orr.species, orr.strain
                   FROM externalnasequence en, oomycetes_cgl_sres.organism orr
                   WHERE en.taxon_id = ? AND en.sequence_version = 1
                   AND en.source_id = ? AND en.sequence_type_id = 1
                   AND orr.taxon_id = ?`;
    const rows = await query(pool, query1, [taxonId, scaffold, taxonId]);
    // MySQL names the column as written in the SELECT (na_sequence_id); the old code read
    // na_sequence_ID, which was always undefined, so this query never found anything.
    const na_seq_id = rows.length > 0 ? rows[0].na_sequence_id ?? rows[0].na_sequence_ID : null;
    if (na_seq_id == null) return res.status(200).json({ data: [] });

    const query2 = `SELECT CONCAT(orr.species, ' ', orr.strain) AS target_organism,
         CONCAT( ena.source_id, ':', sa.target_start, '-' ,sa.target_end) AS 'target_scaffold:location',
         CONCAT(?, ':' ,sa.query_start, '-', sa.query_end ) AS 'query_scaffold:location'
                        FROM samalignment sa, externalnasequence ena, oomycetes_cgl_sres.organism orr
                        WHERE sa.target_na_sequence_id = ?
                        AND sa.query_taxon_id != ?
                        AND (sa.target_start BETWEEN ? AND ?
                        OR sa.target_end BETWEEN ? AND ?
                        OR (sa.target_start <= ? AND sa.target_end >= ?))
                        AND ena.na_sequence_id = sa.query_na_sequence_id
                        AND orr.taxon_id = sa.query_taxon_id
                        AND orr.version = sa.q_version`;
    const data = await query(pool, query2, [scaffold, na_seq_id, taxonId, start, end, start, end, start, end]);
    res.status(200).json({ data });
  } catch (error) {
    sendError(res, error, 'conserved regions');
  }
}
