import type { ReactNode } from "react";
import type { AuditRecord } from "./audit.js";

export interface AdminMetricValue {
  label: string;
  value: number | string;
  detail?: string;
  icon?: ReactNode;
}

export function AdminMetrics({ metrics }: { metrics: readonly AdminMetricValue[] }) {
  return (
    <dl className="miadi-admin-metrics">
      {metrics.map(({ label, value, detail, icon }) => (
        <div className="miadi-admin-metric" key={label}>
          <dt>{label}{icon && <span aria-hidden="true">{icon}</span>}</dt>
          <dd>
            <strong>{value}</strong>
            {detail && <div className="miadi-admin-dim">{detail}</div>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function auditDetails({ metadata = {} }: AuditRecord) {
  const parts: string[] = [];
  if (typeof metadata.name === "string") parts.push(metadata.name);
  if (typeof metadata.from === "string" && typeof metadata.to === "string") parts.push(`${metadata.from} → ${metadata.to}`);
  if (typeof metadata.role === "string") parts.push(metadata.role);
  if (typeof metadata.label === "string") parts.push(metadata.label);
  if (typeof metadata.count === "number") parts.push(String(metadata.count));
  if (Array.isArray(metadata.changed)) {
    const fields = metadata.changed.filter((field): field is string => typeof field === "string");
    if (fields.length) parts.push(`changed ${fields.join(", ")}`);
  }
  if (typeof metadata.via === "string") parts.push(`via ${metadata.via}`);
  if (typeof metadata.type === "string" && typeof metadata.direction === "string") parts.push(`${metadata.type} · ${metadata.direction}`);
  return parts.join(" · ");
}

export function AuditRecords({
  records,
  formatTime,
}: {
  records: readonly AuditRecord[];
  formatTime?: (at: string) => ReactNode;
}) {
  return (
    <ul className="miadi-admin-audit" role="list" aria-label="Audit records">
      {records.map((record) => {
        const details = auditDetails(record);
        return (
          <li key={record.id}>
            <dl className="miadi-admin-audit-fields">
              <div><dt>Action</dt><dd className="miadi-admin-audit-action">{record.action}</dd></div>
              <div><dt>When</dt><dd>{formatTime?.(record.at) ?? <time dateTime={record.at} suppressHydrationWarning>{new Date(record.at).toLocaleString()}</time>}</dd></div>
              <div><dt>Actor</dt><dd>{record.actor_name ?? record.actor_id}</dd></div>
              {(record.entity_type || record.entity_id) && (
                <div>
                  <dt>Entity</dt>
                  <dd>{record.entity_type}{record.entity_id && <div className="miadi-admin-id" title={record.entity_id}><bdi dir="ltr">{record.entity_id}</bdi></div>}</dd>
                </div>
              )}
              {details && <div className="miadi-admin-audit-details"><dt>Details</dt><dd>{details}</dd></div>}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
