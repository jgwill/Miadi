# Scripts Directory - CLI Enhancement Plan

This document outlines the comprehensive plan for enhancing the workflow CLI with new session management and payload processing capabilities.

## 📋 **Complete Enhancement Plan**

### **🎯 Menu Structure Overview**

#### **Current Main Menu Enhancement**
```
Main Menu:
1) GitHub Webhook Setup Guide
2) Agent Management  
3) 🆕 Session Management        ← NEW (Phase 1)
4) View HOWTO Guides
5) System Status
6) Story Generation
7) QSTASH Integration 
8) Workflow Engine
9) 🆕 Payload Summaries        ← NEW (Phase 2)
10) 🆕 Admin Configuration     ← FUTURE (Phase 3)
11) Exit
```

---

## **✅ PHASE 1: Session Management (IMPLEMENTING)**

### **Session Management Submenu**
```
Session Management:
1) Start New Session
2) List Active Sessions
3) Switch Persona/Mode
4) Store Session Content
5) Voice Interaction
6) Walking Notes
7) View Session Content
8) End Session
9) Back to Main Menu
```

### **Implementation Details**

#### **1. Start New Session**
- **Interactive persona selection**: Support "mia", "miette", full IDs
- **Mode selection**: walking, desktop, meditation, etc.
- **User ID prompt**: Default to "live-user"
- **Validation**: Check persona/mode exists
- **Response**: Display session ID and details

#### **2. List Active Sessions**
- **User filtering**: Show sessions for specific user
- **Status display**: Active sessions with timestamps
- **Quick selection**: Choose session for operations
- **Sorting**: Most recent first

#### **3. Switch Persona/Mode**
- **Session selection**: From active sessions list
- **Interactive switching**: Change persona or mode
- **Context preservation**: Maintain session history
- **Capability updates**: Show new resolved capabilities

#### **4. Store Session Content**
- **Content types**: Generic content storage
- **Key naming**: User-friendly content keys
- **TTL options**: Custom expiration times
- **Metadata**: Additional context information

#### **5. Voice Interaction**
- **Input/Output storage**: Voice conversation logging
- **Metadata capture**: Confidence, language, etc.
- **Timestamp tracking**: Conversation chronology
- **Session linking**: Associate with active session

#### **6. Walking Notes**
- **Location integration**: GPS coordinates if available
- **Context capture**: Weather, pace, environment
- **Assimilation notes**: GitHub event processing during walks
- **Voice memo storage**: Audio note references

#### **7. View Session Content**
- **Pattern searching**: Filter by content type
- **Chronological display**: Time-ordered content
- **Content preview**: Truncated content display
- **Export options**: JSON formatting

#### **8. End Session**
- **Session selection**: Choose from active sessions
- **Cleanup confirmation**: Warn about data retention
- **Final summary**: Show session statistics
- **Content preservation**: Notes about data kept

---

## **✅ PHASE 2: Payload Summaries (IMPLEMENTING)**

### **Payload Summaries Submenu**
```
Payload Summaries:
1) View Recent Summaries
2) Filter by Repository
3) Get Summaries Since Date
4) Create Custom Summary
5) Back to Main Menu
```

### **Implementation Details**

#### **1. View Recent Summaries**
- **Default display**: Last 20 events
- **Compact format**: User-friendly descriptions
- **Priority indicators**: High/medium/low markers
- **Repository display**: Show source repository
- **Action types**: push, issues, PRs, etc.

#### **2. Filter by Repository**
- **Repository prompt**: Enter repository name
- **Partial matching**: Support partial repo names
- **Event filtering**: Show only selected repo events
- **Count display**: Number of events found

#### **3. Get Summaries Since Date**
- **Date input**: ISO format or friendly date
- **Time filtering**: Events since specified time
- **Range display**: Show time range covered
- **Event chronology**: Most recent first

#### **4. Create Custom Summary**
- **Manual entry**: Create custom event summaries
- **Metadata input**: Repository, priority, description
- **Storage**: Save to payload summary system
- **Validation**: Ensure required fields

---

## **🔮 PHASE 3: Admin Configuration (FUTURE)**

### **Admin Configuration Submenu**
```
Admin Configuration:
1) View Current Configurations
2) Edit Personas
3) Edit Capabilities  
4) Edit Modes
5) Backup Configurations
6) Back to Main Menu
```

### **Implementation Plan**

#### **1. View Current Configurations**
- **Pretty printing**: Formatted JSON display
- **Statistics**: Count of personas/capabilities/modes
- **Validation status**: Check configuration integrity
- **File locations**: Show config file paths

#### **2. Edit Personas**
- **Interactive editing**: Step-by-step persona modification
- **Field validation**: Ensure required fields present
- **Capability assignment**: Link to available capabilities
- **Preview changes**: Show before/after comparison

#### **3. Edit Capabilities**
- **Category management**: Group by capability categories
- **Permission editing**: Modify capability permissions
- **Description updates**: Edit capability descriptions
- **Dependency checking**: Ensure persona references valid

#### **4. Edit Modes**
- **Context variables**: Edit mode context variables
- **UI adapter settings**: Modify mode UI configurations
- **Trigger phrases**: Edit natural language triggers
- **Capability defaults**: Set default capabilities per mode

#### **5. Backup Configurations**
- **Automatic backups**: Create timestamped backups
- **Manual backups**: User-initiated backup creation
- **Restore functionality**: Rollback to previous versions
- **Backup listing**: Show available backup files

---

## **🚀 PHASE 4: Advanced Features (FUTURE)**

### **Integration Enhancements**

#### **Walking Workflow Integration**
```bash
# Complete walking session example
session_management_menu() {
  1) Start session: "mia" + "walking" + "live-user"
  2) Auto-store location context
  3) Periodic walking note prompts
  4) Voice interaction recording
  5) GitHub event integration
  6) Session summary generation
}
```

#### **Payload Processing Pipeline**
```bash
# Automated payload processing
payload_processing_workflow() {
  1) Fetch recent GitHub events
  2) Filter by repository/priority
  3) Generate walking discussion topics
  4) Store in active session
  5) Create voice interaction prompts
}
```

#### **Configuration Management**
```bash
# Safe configuration editing
admin_workflow() {
  1) Create automatic backup
  2) Interactive JSON editing
  3) Real-time validation
  4) Test configuration loading
  5) Rollback on errors
  6) Deploy new configuration
}
```

### **User Experience Enhancements**

#### **Smart Defaults & Memory**
- **Recent selections**: Remember last used persona/mode
- **Auto-completion**: Tab completion for common values
- **Context awareness**: Suggest relevant actions
- **Session continuity**: Resume interrupted sessions

#### **Visual Improvements**
- **Status indicators**: ✅ ❌ 🔄 ⚠️ for various states
- **Progress tracking**: Show operation progress
- **Color coding**: Success (green), error (red), info (blue)
- **Formatted output**: Pretty JSON, tables, lists

#### **Error Handling & Recovery**
- **Network resilience**: Retry failed requests
- **Input validation**: Prevent invalid operations
- **Graceful degradation**: Work with partial functionality
- **Recovery suggestions**: Help users fix issues

### **Testing Strategy**

#### **Automated Testing**
- **API endpoint testing**: Verify all new endpoints work
- **Error condition testing**: Handle network failures
- **Input validation testing**: Test edge cases
- **Integration testing**: End-to-end workflows

#### **Manual Testing Scenarios**
1. **Complete walking workflow**: Start → Notes → Voice → End
2. **Payload integration**: View → Filter → Store → Discuss  
3. **Configuration management**: Edit → Validate → Backup → Restore
4. **Error recovery**: Network failures → Invalid sessions → Malformed data

---

## **📂 File Organization**

### **Implementation Files**
```
scripts/
├── workflow-cli.sh              ← Main CLI (enhanced)
├── CLAUDE.md                    ← This documentation
├── session-functions.sh         ← Session management functions
├── payload-functions.sh         ← Payload processing functions
├── admin-functions.sh           ← Admin configuration functions (future)
└── cli-utils.sh                 ← Shared utility functions
```

### **Configuration Files**
```
data/
├── personas.json                ← Agent personas
├── capabilities.json            ← Available capabilities
├── modes.json                   ← Interaction modes
└── backups/                     ← Configuration backups
    ├── personas.TIMESTAMP.json
    ├── capabilities.TIMESTAMP.json
    └── modes.TIMESTAMP.json
```

---

## **🎯 Implementation Priorities**

### **✅ Immediate (Phases 1-2)**
- [x] Session Management menu and functions
- [x] Payload Summaries menu and functions
- [x] Integration with existing CLI structure
- [x] Basic error handling and validation

### **📋 Short Term (Phase 3)**
- [ ] Admin Configuration management
- [ ] Configuration backup/restore
- [ ] Interactive JSON editing
- [ ] Advanced validation

### **🔮 Long Term (Phase 4)**
- [ ] Advanced walking workflows
- [ ] AI-powered suggestions
- [ ] Cross-session analytics
- [ ] Performance optimization

---

**This plan ensures the CLI grows systematically while maintaining usability and reliability. Phases 1-2 provide immediate value, while phases 3-4 build advanced administrative and workflow capabilities.**