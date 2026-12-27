# @miadi/admin-ui

React views for administrative metrics and audit records, with a typed reader for the Factory audit endpoint.

```tsx
import { AdminMetrics, AuditRecords } from "@miadi/admin-ui";
import "@miadi/admin-ui/styles.css";

<AdminMetrics metrics={[{ label: "Active circles", value: activeCircles }]} />
<AuditRecords records={auditPage.records} />
```

`AuditRecords` renders the action, time, actor, entity and selected detail fields. It supports a host-provided time formatter. The stylesheet follows the host's text color and supports the optional `--miadi-admin-panel`, `--miadi-admin-border` and `--miadi-admin-dim` variables.

```ts
import { readAuditPage, type AuditTransport } from "@miadi/admin-ui/audit";

const request: AuditTransport = async (path, options) => {
  const response = await authenticatedFetch(path, options);
  return { ok: response.ok, status: response.status, data: await response.json() };
};

const result = await readAuditPage(request, { entityType: "circle", limit: 25 });
if (result.ok) showAuditRecords(result.data.records);
```

The host supplies its authorized transport and handles loading, errors and paging. Keep privileged credentials in the host's existing authentication boundary. The Factory checks `manage_people` on the audit request.
