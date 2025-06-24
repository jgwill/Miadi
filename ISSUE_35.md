# Issue #35: Webhook System Enhancements

## Objective
Enhance the GitHub webhook system with improved data processing, TTL management, and agent-friendly data transformation for "Spiral Agents" (voice conversation agents).

## Requirements
1. **Timestamp Format**: Change from `20250623T14391` to `YYmmDDHHmmss` format
2. **JSON ETL Parser**: Create transformer for GitHub webhook data to extract essential fields for agents
3. **TTL Management**: Implement configurable TTL using environment variables
4. **Documentation Updates**: Update OpenAPI specs and ROADMAP
5. **Agent Data Structure**: Focus on: title, labels, body, assignee, comments, stars, reactions, branch

## Progress

### ✅ Environment Variables Added
```
EH_TIMEZONE="-5"
EH_TIMEZONE_NAME="America/New_York"
EH_WEBHOOK_GITHUB_TTL='604800'  # 1 week
EH_MEMORY_TTL='-1'
EH_STORY_TTL='2204800'
EH_REDSTONE_TTL='604800'
EH_LATTICE_TTL='604800'
```

### 🔄 In Progress
- [ ] Create GitHub webhook ETL parser class
- [ ] Update webhook route with new timestamp format
- [ ] Implement TTL configuration
- [ ] Update OpenAPI specifications
- [ ] Update ROADMAP.md

### 📝 Notes
- Current example: `Workspace.jgwill.Miadi:issue.34.20250623T14391`
- Target format: `Workspace.jgwill.Miadi:issue.34.250623143900`
- TTL: 1 week (604800 seconds) for webhook data

## Next Steps
1. Analyze current webhook data structure
2. Create ETL parser class
3. Update webhook implementation
4. Update documentation
