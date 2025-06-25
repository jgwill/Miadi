# RedStones API Enhancement - Ledger 2506251655

## Current State
- The `/api/redstones/{key}` endpoint only supported individual key operations via path parameters
- No bulk operations were available for redstones (gather/collect/scan)
- OpenAPI specifications needed updates to reflect new functionality

## Intention
- Extend the redstones API to support gather/collect/scan operations like the memory API
- Enable bulk retrieval of redstones using pattern matching
- Maintain backward compatibility with existing individual key operations
- Update all relevant OpenAPI specifications

## Implementation

### 1. Enhanced RedStones Route (`app/api/redstones/route.ts`)
- **Added query-based operations**: `/api/redstones?pattern=*&list=true&gather=true`
- **Added collect operation**: POST to `/api/redstones` with `{ keys: ["key1", "key2"] }`
- **Maintained backward compatibility**: Path-based operations still work
- **Proper authentication**: Readers can gather/collect, writers can also store

### 2. New Functionality
#### Gather RedStones
- `GET /api/redstones?pattern=*` - get all redstones with values
- `GET /api/redstones?pattern=tutorial*&limit=50` - pattern matching with limits
- `GET /api/redstones?list=true` - list keys only, no values

#### Collect RedStones  
- `POST /api/redstones` with `{ keys: ["key1", "key2"], limit: 10 }`
- Retrieve specific redstones by key list

### 3. OpenAPI Specifications Updated
- **miadi-250509-narrativegroup-complete.yml**: Added full redstones functionality
- **miadi-250509-narrativegroup-redstone-reader.yml**: Added gather/collect for readers
- **miadi-250509-narrativegroup-redstone-writer.yml**: Added all operations for writers

### 4. New Response Schemas
- `RedStoneGatherResponse`: For pattern-based gathering with items array
- `RedStoneListResponse`: For key-only listing
- `RedStoneCollectRequest/Response`: For bulk collection by key list

## API Examples

### Gather RedStones by Pattern
```bash
GET /api/redstones?pattern=tutorial*&limit=50
```

### List RedStone Keys Only
```bash
GET /api/redstones?list=true&pattern=*
```

### Collect Specific RedStones
```bash
POST /api/redstones
{
  "keys": ["example", "tutorial", "guide"],
  "limit": 10
}
```

## Evolution
- ✅ Enhanced redstones route with gather/collect/scan operations
- ✅ Maintained backward compatibility with path-based operations  
- ✅ Updated all three OpenAPI specifications
- ✅ Added proper schemas and examples
- ✅ TypeScript compilation verified

## Status: Completed
The redstones API now supports full gather/collect/scan operations consistent with the memory API while maintaining all existing functionality. Readers can access redstones through multiple methods, and the OpenAPI specs are updated for documentation and AI agent usage. 