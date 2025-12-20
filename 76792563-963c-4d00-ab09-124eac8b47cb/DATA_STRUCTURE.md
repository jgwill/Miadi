# Label Inventory Data Structure

> Tracks repository label creation and label-to-issue applications across GitHub webhooks.

## Overview

Two distinct webhook events captured:
1. **Label Created** (`label` event, action: `created`) - New label definition in repo
2. **Label Applied** (`issues` event, action: `labeled`) - Label attached to issue

---

## Redis Key Schema

### 📦 Label Registry (per repository)

```
Key Pattern: labels:registry:{owner}:{repo}
Type: HASH
TTL: None (persistent)

Fields:
  {label_name} → JSON string containing label metadata
```

**Example:**
```redis
HSET labels:registry:jgwill:Miadi "actionnable" '{"name":"actionnable","description":"implies that in context of webhook, the Miadi handler will trigger automated non-interactive agents","color":"0E8A16","created_at":"2025-12-20T11:15:00Z","created_by":"jgwill"}'
```

### 📊 Label Application Log (append-only)

```
Key Pattern: labels:applied:{owner}:{repo}
Type: LIST (LPUSH for newest first)
TTL: 90 days (configurable)

Elements: JSON strings of application events
```

**Example:**
```redis
LPUSH labels:applied:jgwill:Miadi '{"label":"actionnable","issue_number":142,"action":"labeled","applied_at":"2025-12-20T11:20:00Z","applied_by":"github-actions[bot]"'
```

### 📈 Label Usage Counter

```
Key Pattern: labels:usage:{owner}:{repo}:{label_name}
Type: STRING (integer counter)
TTL: None

Value: Count of times label applied to issues
```

**Example:**
```redis
INCR labels:usage:jgwill:Miadi:actionnable
```
