import {getSql, sql, type ReviewRow} from './db'
import {fetchVideoMeta} from './youtube'
import {typedInfo, TypedError, type validateTyped} from './typed-review'

export async function findTyped(type:string,key:string) {
  const [row] = await sql`SELECT r.id,r.latest_version,r.updated_at,v.data FROM reviews r JOIN review_versions v ON v.review_id=r.id AND v.version=r.latest_version WHERE v.data->>'type'=${type} AND right(v.data->>'subject',length(${key}::text)+1)=':'||${key} ORDER BY r.updated_at DESC LIMIT 1`
  return row ? {id:row.id,latest_version:row.latest_version,updated_at:row.updated_at,...typedInfo(row.data)!} : null
}

export async function publishTyped(p:ReturnType<typeof validateTyped>) {
  const db = getSql()
  const meta = p.videoId ? await fetchVideoMeta(p.videoId) : null
  // Acquire the lock in a separate statement: the write must get a fresh READ COMMITTED snapshot after waiting. This also serializes adoption of different rows for the same subject.
  const [,rows] = await db.transaction([
    db`SELECT pg_advisory_xact_lock(184529, 261214)`,
    db`WITH owned AS (
      SELECT r.id FROM reviews r JOIN review_versions v ON v.review_id=r.id AND v.version=r.latest_version
      WHERE v.data->>'type'=${p.type} AND right(v.data->>'subject',length(${p.key}::text)+1)=':'||${p.key} ORDER BY r.updated_at DESC LIMIT 1
    ), target AS (
      SELECT r.*, v.data,v.markdown FROM reviews r LEFT JOIN review_versions v ON v.review_id=r.id AND v.version=r.latest_version
      WHERE r.id=COALESCE((SELECT id FROM owned), ${p.adopt ?? null}::uuid, (SELECT id FROM reviews WHERE video_id=${p.videoId} ORDER BY updated_at DESC LIMIT 1)) FOR UPDATE OF r
    ), decision AS (
      SELECT CASE WHEN t.id IS NULL THEN CASE WHEN ${p.adopt ?? null}::uuid IS NULL THEN 'created' ELSE 'missing' END
        WHEN t.data->>'type' IS NULL AND t.video_id IS NOT NULL AND ${p.videoId}::text IS NOT NULL AND t.video_id IS DISTINCT FROM ${p.videoId}::text THEN 'taken'
        WHEN t.data->>'type' IS NULL THEN 'adopted'
        WHEN t.data->>'type' IS DISTINCT FROM ${p.type} OR t.data->>'subject' IS DISTINCT FROM ${p.subject} THEN 'taken'
        WHEN (t.data->>'revision')::bigint > ${p.subject_revision} THEN 'stale'
        WHEN t.data->>'data_sha256'=${p.data.data_sha256} AND t.markdown=${p.markdown} AND t.data->>'visibility'=${p.visibility} THEN 'unchanged'
        ELSE 'updated' END outcome FROM (VALUES(1)) seed(i) LEFT JOIN target t ON true
    ), created AS (
      INSERT INTO reviews(video_url,video_id,title,channel,latest_version) SELECT ${p.video_url},${p.videoId},${p.title},${meta?.channel ?? null},1 FROM decision WHERE outcome='created' RETURNING *
    ), updated AS (
      UPDATE reviews r SET latest_version=r.latest_version+1,title=${p.title},updated_at=now() FROM target t,decision d WHERE r.id=t.id AND d.outcome IN ('updated','adopted') RETURNING r.*
    ), written AS (SELECT * FROM created UNION ALL SELECT * FROM updated), inserted AS (
      INSERT INTO review_versions(review_id,version,model,title,markdown,data) SELECT id,latest_version,${`miadi-factory · ${p.type} template v${p.template.version}`},${p.title},${p.markdown},${JSON.stringify(p.data)}::jsonb FROM written RETURNING data
    ) SELECT outcome,COALESCE((SELECT to_jsonb(w) FROM written w),(SELECT to_jsonb(t)-'data'-'markdown' FROM target t)) review, COALESCE((SELECT data FROM inserted),(SELECT data FROM target)) data FROM decision`
  ],{isolationLevel:'ReadCommitted'})
  const {outcome, review, data} = rows[0]
  if (outcome === 'missing') throw new TypedError('adopt',400)
  if (outcome === 'taken' || outcome === 'stale') throw new TypedError(outcome,409)
  return {outcome:String(outcome),review:review as ReviewRow,info:typedInfo(data)!}
}
