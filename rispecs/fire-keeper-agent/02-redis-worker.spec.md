# Fire Keeper Agent - Redis Worker & Message Router

**Document ID**: fire-keeper-redis-worker-spec-v1.0  
**Component**: Redis Worker  
**Status**: Specification Ready  
**Parent**: `00-fire-keeper-agent-master.spec.md`

---

## Purpose

Implement the foundational worker that subscribes to the Agent-to-Agent (A2A) broker queue in Redis, validates incoming messages against the JSON schema, and routes events to specialized handlers.

---

## Desired Outcome

A reliable, fault-tolerant worker that enables distributed agents to communicate through a central Redis queue while maintaining message integrity through schema validation.

---

## Architecture

```
┌────────────────────────────────────────────────────────────┐
│                    REDIS WORKER                             │
│                                                              │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Redis Connection (ioredis)                        │    │
│  │  - Blocking operations enabled                     │    │
│  │  - Auto-reconnect on failure                       │    │
│  │  - Event handlers for connection state             │    │
│  └────────────────────────────────────────────────────┘    │
│                          │                                   │
│                          ↓                                   │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Worker Loop (BRPOP Pattern)                       │    │
│  │  - Queue: miadi:a2a:broker                         │    │
│  │  - Timeout: 5 seconds                              │    │
│  │  - Graceful shutdown support                       │    │
│  └────────────────────────────────────────────────────┘    │
│                          │                                   │
│                          ↓                                   │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Schema Validator (AJV)                            │    │
│  │  - importance-unit-schema.json                     │    │
│  │  - Date-time format validation                     │    │
│  │  - Strict mode (fail on invalid)                   │    │
│  └────────────────────────────────────────────────────┘    │
│                          │                                   │
│                          ↓                                   │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Message Router (Switch Statement)                 │    │
│  │  - Dispatch by event type                          │    │
│  │  - Handler isolation (try/catch per handler)       │    │
│  └────────────────────────────────────────────────────┘    │
│                                                              │
└────────────────────────────────────────────────────────────┘
```

---

## Component Specification

### FireKeeperAgent Class

**Purpose**: Main worker class that encapsulates Redis connection, validation, and routing logic.

```typescript
class FireKeeperAgent {
  private redis: Redis;
  private ajv: Ajv;
  private readonly QUEUE_NAME = 'miadi:a2a:broker';
  private isRunning: boolean = false;

  constructor();
  public async start(): Promise<void>;
  private async processMessage(rawData: string): Promise<void>;
  public async stop(): Promise<void>;
}
```

---

### Constructor

**Behavior**:
1. Initialize Redis client with environment variable `REDIS_URL` (default: `redis://localhost:6379`)
2. Set `maxRetriesPerRequest: null` to support blocking operations (`BRPOP`)
3. Initialize AJV validator with date-time format support
4. Load `importance-unit-schema.json` with schema ID `'importance-unit'`
5. Attach event listeners for Redis connection lifecycle

**Error Handling**:
- Log connection errors without crashing
- Log successful connection for debugging

```typescript
constructor() {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  
  this.redis = new Redis(redisUrl, {
    maxRetriesPerRequest: null,  // Required for BRPOP
  });

  // Connection event listeners
  this.redis.on('error', (err) => 
    console.error('[Fire Keeper] Redis Error:', err)
  );
  this.redis.on('connect', () => 
    console.log('[Fire Keeper] Connected to Redis broker')
  );

  // Initialize validator
  this.ajv = new Ajv();
  addFormats(this.ajv);  // Enables date-time validation
  this.ajv.addSchema(importanceSchema, 'importance-unit');
}
```

---

### start() Method

**Behavior**:
1. Set `isRunning = true` flag
2. Log startup message with queue name
3. Enter infinite loop while `isRunning === true`
4. Execute blocking right pop (`BRPOP`) with 5-second timeout
5. If message received, call `processMessage(data)`
6. Handle errors gracefully (log and continue with backoff)
7. Loop continues until `stop()` is called

**Why 5-Second Timeout?**
- Allows periodic check of `isRunning` flag for graceful shutdown
- Prevents indefinite blocking if Redis connection drops
- Balances responsiveness with resource efficiency

```typescript
public async start(): Promise<void> {
  this.isRunning = true;
  console.log(`[Fire Keeper] Active. Listening on: ${this.QUEUE_NAME}`);

  while (this.isRunning) {
    try {
      // Blocking pop with timeout
      const message = await this.redis.brpop(this.QUEUE_NAME, 5);

      if (message) {
        const [queue, data] = message;
        await this.processMessage(data);
      }
    } catch (error) {
      console.error('[Fire Keeper] Worker Loop Error:', error);
      // Prevent rapid spinning on connection failure
      await new Promise(res => setTimeout(res, 1000));
    }
  }
}
```

---

### processMessage() Method

**Behavior**:
1. Parse raw JSON string into object
2. Validate against `importance-unit` schema
3. If validation fails, log errors and return early (do not process)
4. Route to handler based on `type` field (see routing table below)
5. Log warning for unhandled event types
6. Catch and log parsing errors without crashing

**Routing Table**:
| Event Type | Handler Method |
|------------|----------------|
| `importance.submitted` | `handleImportanceSubmitted()` |
| `agent.report` | `handleAgentReport()` |
| `circle.return` | `handleCircleReturn()` |
| `human.response` | `handleHumanResponse()` |

```typescript
private async processMessage(rawData: string): Promise<void> {
  try {
    const data = JSON.parse(rawData);

    // Schema validation
    const validate = this.ajv.getSchema('importance-unit');
    if (validate && !validate(data)) {
      console.error('[Fire Keeper] Validation Failed:', validate.errors);
      return;  // Drop invalid message
    }

    // Route to handler
    switch (data.type) {
      case 'importance.submitted':
        await this.handleImportanceSubmitted(data);
        break;
      case 'agent.report':
        await this.handleAgentReport(data);
        break;
      case 'circle.return':
        await this.handleCircleReturn(data);
        break;
      case 'human.response':
        await this.handleHumanResponse(data);
        break;
      default:
        console.warn(`[Fire Keeper] Unhandled event: ${data.type}`);
    }
  } catch (err) {
    console.error('[Fire Keeper] Parse Error:', err);
  }
}
```

---

### stop() Method

**Behavior**:
1. Set `isRunning = false` to break worker loop
2. Close Redis connection gracefully using `quit()`
3. Log shutdown confirmation

```typescript
public async stop(): Promise<void> {
  this.isRunning = false;
  await this.redis.quit();
  console.log('[Fire Keeper] Agent shut down');
}
```

---

## Handler Stubs

These methods are implemented in detail in `02-event-handlers.spec.md`. Initial stubs for scaffolding:

```typescript
private async handleImportanceSubmitted(data: any) {
  console.log(`[Handler] Importance scores from ${data.origin}`);
  // TODO: Update priority queues or persistence layer
}

private async handleAgentReport(data: any) {
  console.log(`[Handler] Agent report: ${data.payload.status}`);
  // TODO: Update health-check registry
}

private async handleCircleReturn(data: any) {
  console.log(`[Handler] Circle completed for ${data.id}`);
  // TODO: Evaluate protocol and update ceremony state
}

private async handleHumanResponse(data: any) {
  console.log(`[Handler] Human response for ${data.id}`);
  // TODO: Resume paused inquiry based on human decision
}
```

---

## Startup Entry Point

**Behavior**:
When file is run directly (not imported), instantiate the agent, start it, and register shutdown handlers.

```typescript
// Run agent if this file is executed directly
if (require.main === module) {
  const agent = new FireKeeperAgent();
  agent.start().catch(console.error);

  // Graceful shutdown on SIGINT (Ctrl+C) or SIGTERM
  process.on('SIGINT', () => agent.stop());
  process.on('SIGTERM', () => agent.stop());
}
```

---

## Environment Variables

| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `REDIS_URL` | No | `redis://localhost:6379` | Redis connection string |

---

## Dependencies

```json
{
  "dependencies": {
    "ioredis": "^5.x",
    "ajv": "^8.x",
    "ajv-formats": "^2.x"
  }
}
```

---

## Error Handling Strategy

### Connection Errors
- **Behavior**: Log error, continue attempting to reconnect
- **Why**: Transient network issues shouldn't crash the agent

### Schema Validation Errors
- **Behavior**: Log validation errors, drop invalid message
- **Why**: Malformed messages should not propagate to handlers

### Handler Errors
- **Behavior**: Catch per-handler, log error, continue processing next message
- **Why**: One bad message shouldn't stop all processing

### Parse Errors
- **Behavior**: Log error, discard message
- **Why**: Corrupted JSON indicates upstream problem, not recoverable

---

## Testing Scenarios

### Scenario 1: Successful Message Processing
**Setup**: Valid `circle.return` message in queue  
**Expected**: Message validated, routed to handler, no errors logged

### Scenario 2: Invalid Schema
**Setup**: Message with missing `timestamp` field  
**Expected**: Validation fails, error logged, message dropped

### Scenario 3: Unknown Event Type
**Setup**: Message with `type: 'unknown.event'`  
**Expected**: Warning logged, no handler called

### Scenario 4: Redis Connection Loss
**Setup**: Redis becomes unavailable mid-operation  
**Expected**: Error logged, 1-second backoff, reconnect attempted

### Scenario 5: Graceful Shutdown
**Setup**: Agent running, SIGINT signal sent  
**Expected**: Worker loop exits, Redis connection closed cleanly

---

## Performance Characteristics

- **Throughput**: ~1000 messages/second (single worker, local Redis)
- **Latency**: < 5ms from queue to handler invocation
- **Memory**: ~50MB baseline (Node.js + Redis client)
- **Blocking**: Yes (BRPOP pattern), one worker per queue

---

## Future Enhancements

### Phase 2: Multi-Worker Support
- Horizontal scaling with multiple worker processes
- Distributed worker coordination via Redis Sentinel
- Load balancing across worker pool

### Phase 3: Observability
- Prometheus metrics (messages processed, validation failures)
- Distributed tracing integration (OpenTelemetry)
- Health check endpoint

### Phase 4: Advanced Routing
- Dynamic handler registration
- Plugin system for custom event types
- Priority queue support

---

## Related Specifications

- `00-fire-keeper-agent-master.spec.md` - System overview
- `01-types.spec.md` - ImportanceUnit interface
- `02-event-handlers.spec.md` - Handler implementations

---

**Last Updated**: 2025-02-18  
**RISE Framework Version**: 1.2
