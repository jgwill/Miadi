/**
 * STC File Parser
 * Parses structural tension chart markdown files
 * Extracts goals, issues, mastery observations, and charts
 */

export interface STCGoal {
  id: string;
  title: string;
  description: string;
  desiredOutcome: string;
  currentReality?: string;
  actionSteps?: string[];
  status: 'draft' | 'active' | 'achieved' | 'paused';
  createdAt?: string;
  updatedAt?: string;
  linkedIssues?: string[];
  narrativeBeats?: string[];
}

export interface STCIssue {
  id: string;
  title: string;
  description: string;
  currentReality: string;
  category: 'technical' | 'relational' | 'structural' | 'narrative';
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'in_progress' | 'resolved' | 'wont_fix';
  githubIssue?: string;
  linkedGoals?: string[];
  observations?: string[];
}

export interface STCMastery {
  skill: string;
  currentLevel: 'novice' | 'beginner' | 'intermediate' | 'advanced' | 'master';
  targetLevel: 'novice' | 'beginner' | 'intermediate' | 'advanced' | 'master';
  observations: string[];
  notMasteringYet?: string[];
  practiceAreas?: string[];
  linkedGoals?: string[];
}

export interface STCKin {
  title: string;
  identityAndPurpose: string[];
  lineageAndRelations: string[];
  responsibilitiesAndBoundaries: string[];
  accountabilityAndChangeLog: string[];
}

export interface STCChart {
  id: string;
  title: string;
  desiredOutcome: string;
  currentReality: string;
  actionSteps: Array<{
    id: string;
    title: string;
    status: 'pending' | 'in_progress' | 'complete';
    notes?: string;
  }>;
  goals: STCGoal[];
  issues: STCIssue[];
  mastery: STCMastery[];
  metadata: {
    version: string;
    createdAt: string;
    updatedAt: string;
  };
}

/**
 * Parse STCGOAL.md file content
 */
export function parseSTCGoalFile(content: string): STCGoal[] {
  const goals: STCGoal[] = [];
  
  // Split by goal sections (## headings)
  const sections = content.split(/^## /gm).filter(s => s.trim());
  
  for (const section of sections) {
    const lines = section.split('\n');
    const title = lines[0]?.trim() || 'Untitled Goal';
    
    const goal: STCGoal = {
      id: generateId(title),
      title,
      description: '',
      desiredOutcome: '',
      status: 'draft',
    };
    
    let currentField = 'description';
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      
      if (line.startsWith('### Desired Outcome')) {
        currentField = 'desiredOutcome';
        continue;
      } else if (line.startsWith('### Current Reality')) {
        currentField = 'currentReality';
        continue;
      } else if (line.startsWith('### Action Steps')) {
        currentField = 'actionSteps';
        goal.actionSteps = [];
        continue;
      } else if (line.startsWith('### Status')) {
        const statusMatch = line.match(/Status:\s*(\w+)/i);
        if (statusMatch) {
          goal.status = statusMatch[1].toLowerCase() as STCGoal['status'];
        }
        continue;
      }
      
      const trimmedLine = line.trim();
      if (!trimmedLine) continue;
      
      if (currentField === 'actionSteps' && trimmedLine.startsWith('- ')) {
        goal.actionSteps = goal.actionSteps || [];
        goal.actionSteps.push(trimmedLine.substring(2));
      } else if (currentField === 'desiredOutcome') {
        goal.desiredOutcome += (goal.desiredOutcome ? '\n' : '') + trimmedLine;
      } else if (currentField === 'currentReality') {
        goal.currentReality = (goal.currentReality || '') + (goal.currentReality ? '\n' : '') + trimmedLine;
      } else if (currentField === 'description') {
        goal.description += (goal.description ? '\n' : '') + trimmedLine;
      }
    }
    
    if (goal.title && goal.title !== 'Untitled Goal') {
      goals.push(goal);
    }
  }
  
  return goals;
}

/**
 * Parse STCISSUE.md file content
 */
export function parseSTCIssueFile(content: string): STCIssue[] {
  const issues: STCIssue[] = [];
  
  const sections = content.split(/^## /gm).filter(s => s.trim());
  
  for (const section of sections) {
    const lines = section.split('\n');
    const title = lines[0]?.trim() || 'Untitled Issue';
    
    const issue: STCIssue = {
      id: generateId(title),
      title,
      description: '',
      currentReality: '',
      category: 'technical',
      severity: 'medium',
      status: 'open',
    };
    
    let currentField = 'description';
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      
      if (line.startsWith('### Current Reality')) {
        currentField = 'currentReality';
        continue;
      } else if (line.startsWith('### Category')) {
        const match = line.match(/Category:\s*(\w+)/i);
        if (match) {
          issue.category = match[1].toLowerCase() as STCIssue['category'];
        }
        continue;
      } else if (line.startsWith('### Severity')) {
        const match = line.match(/Severity:\s*(\w+)/i);
        if (match) {
          issue.severity = match[1].toLowerCase() as STCIssue['severity'];
        }
        continue;
      } else if (line.startsWith('### Status')) {
        const match = line.match(/Status:\s*(\w+)/i);
        if (match) {
          issue.status = match[1].toLowerCase().replace(' ', '_') as STCIssue['status'];
        }
        continue;
      } else if (line.startsWith('### GitHub Issue')) {
        const match = line.match(/GitHub Issue:\s*(.+)/i);
        if (match) {
          issue.githubIssue = match[1].trim();
        }
        continue;
      }
      
      const trimmedLine = line.trim();
      if (!trimmedLine) continue;
      
      if (currentField === 'currentReality') {
        issue.currentReality += (issue.currentReality ? '\n' : '') + trimmedLine;
      } else if (currentField === 'description') {
        issue.description += (issue.description ? '\n' : '') + trimmedLine;
      }
    }
    
    if (issue.title && issue.title !== 'Untitled Issue') {
      issues.push(issue);
    }
  }
  
  return issues;
}

/**
 * Parse STCMASTERY.md file content
 */
export function parseSTCMasteryFile(content: string): STCMastery[] {
  const masteries: STCMastery[] = [];
  
  const sections = content.split(/^## /gm).filter(s => s.trim());
  
  for (const section of sections) {
    const lines = section.split('\n');
    const skill = lines[0]?.trim() || 'Untitled Skill';
    
    const mastery: STCMastery = {
      skill,
      currentLevel: 'beginner',
      targetLevel: 'intermediate',
      observations: [],
    };
    
    let currentField = 'observations';
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      
      if (line.startsWith('### Current Level')) {
        const match = line.match(/Current Level:\s*(\w+)/i);
        if (match) {
          mastery.currentLevel = match[1].toLowerCase() as STCMastery['currentLevel'];
        }
        continue;
      } else if (line.startsWith('### Target Level')) {
        const match = line.match(/Target Level:\s*(\w+)/i);
        if (match) {
          mastery.targetLevel = match[1].toLowerCase() as STCMastery['targetLevel'];
        }
        continue;
      } else if (line.startsWith('### Not Mastering Yet')) {
        currentField = 'notMasteringYet';
        mastery.notMasteringYet = [];
        continue;
      } else if (line.startsWith('### Observations')) {
        currentField = 'observations';
        continue;
      } else if (line.startsWith('### Practice Areas')) {
        currentField = 'practiceAreas';
        mastery.practiceAreas = [];
        continue;
      }
      
      const trimmedLine = line.trim();
      if (!trimmedLine || !trimmedLine.startsWith('- ')) continue;
      
      const item = trimmedLine.substring(2);
      
      if (currentField === 'notMasteringYet') {
        mastery.notMasteringYet = mastery.notMasteringYet || [];
        mastery.notMasteringYet.push(item);
      } else if (currentField === 'observations') {
        mastery.observations.push(item);
      } else if (currentField === 'practiceAreas') {
        mastery.practiceAreas = mastery.practiceAreas || [];
        mastery.practiceAreas.push(item);
      }
    }
    
    if (mastery.skill && mastery.skill !== 'Untitled Skill') {
      masteries.push(mastery);
    }
  }
  
  return masteries;
}

/**
 * Parse STCKIN.md file content
 */
export function parseSTCKinFile(content: string): STCKin[] {
  const kinshipThreads: STCKin[] = [];

  const sections = content.split(/^## /gm).filter(s => s.trim());

  for (const section of sections) {
    const lines = section.split('\n');
    const title = lines[0]?.trim() || 'Untitled Kinship Thread';

    const kinshipThread: STCKin = {
      title,
      identityAndPurpose: [],
      lineageAndRelations: [],
      responsibilitiesAndBoundaries: [],
      accountabilityAndChangeLog: [],
    };

    let currentField: keyof Omit<STCKin, 'title'> = 'identityAndPurpose';

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];

      if (line.startsWith('### Identity and Purpose')) {
        currentField = 'identityAndPurpose';
        continue;
      } else if (line.startsWith('### Lineage and Relations')) {
        currentField = 'lineageAndRelations';
        continue;
      } else if (line.startsWith('### Responsibilities and Boundaries')) {
        currentField = 'responsibilitiesAndBoundaries';
        continue;
      } else if (line.startsWith('### Accountability and Change Log')) {
        currentField = 'accountabilityAndChangeLog';
        continue;
      }

      const trimmedLine = line.trim();
      if (!trimmedLine || !trimmedLine.startsWith('- ')) continue;

      kinshipThread[currentField].push(trimmedLine.substring(2));
    }

    if (kinshipThread.title && kinshipThread.title !== 'Untitled Kinship Thread') {
      kinshipThreads.push(kinshipThread);
    }
  }

  return kinshipThreads;
}

/**
 * Parse full STC.md chart file
 */
export function parseSTCFile(content: string): STCChart | null {
  const lines = content.split('\n');
  
  // Extract title
  const titleLine = lines.find(l => l.startsWith('# '));
  const title = titleLine?.replace('# ', '').trim() || 'Untitled Chart';
  
  const chart: STCChart = {
    id: generateId(title),
    title,
    desiredOutcome: '',
    currentReality: '',
    actionSteps: [],
    goals: [],
    issues: [],
    mastery: [],
    metadata: {
      version: '1.0.0',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
  
  let currentSection = '';
  
  for (const line of lines) {
    if (line.startsWith('## Desired Outcome')) {
      currentSection = 'desiredOutcome';
      continue;
    } else if (line.startsWith('## Current Reality')) {
      currentSection = 'currentReality';
      continue;
    } else if (line.startsWith('## Action Steps')) {
      currentSection = 'actionSteps';
      continue;
    }
    
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;
    
    if (currentSection === 'desiredOutcome') {
      chart.desiredOutcome += (chart.desiredOutcome ? '\n' : '') + trimmedLine;
    } else if (currentSection === 'currentReality') {
      chart.currentReality += (chart.currentReality ? '\n' : '') + trimmedLine;
    } else if (currentSection === 'actionSteps' && trimmedLine.startsWith('- ')) {
      const stepText = trimmedLine.substring(2);
      const isComplete = stepText.startsWith('[x]') || stepText.startsWith('[X]');
      const isInProgress = stepText.includes('(in progress)');
      
      chart.actionSteps.push({
        id: generateId(stepText),
        title: stepText.replace(/^\[[xX ]\]\s*/, '').replace(/\(in progress\)/i, '').trim(),
        status: isComplete ? 'complete' : isInProgress ? 'in_progress' : 'pending',
      });
    }
  }
  
  return chart;
}

/**
 * Generate template content for STC files
 */
export function generateSTCGoalTemplate(): string {
  return `# STC Goals

## Example Goal

A clear description of what you want to create.

### Desired Outcome
Describe the specific result you want to bring into being.

### Current Reality
Honestly assess where you are now in relation to this goal.

### Action Steps
- Step 1: Strategic secondary choice
- Step 2: Another supporting action
- Step 3: Continue building momentum

### Status: draft
`;
}

export function generateSTCIssueTemplate(): string {
  return `# STC Issues

## Example Issue

Description of the current reality problem.

### Current Reality
What is actually happening that creates tension.

### Category: technical
### Severity: medium
### Status: open
### GitHub Issue: (optional - link to GitHub issue)
`;
}

export function generateSTCMasteryTemplate(): string {
  return `# STC Mastery

## Example Skill

### Current Level: beginner
### Target Level: intermediate

### Observations
- What I'm noticing about my current skill level
- Patterns in my learning

### Not Mastering Yet
- Specific capability I haven't developed
- Another area needing growth

### Practice Areas
- Deliberate practice focus 1
- Deliberate practice focus 2
`;
}

export function generateSTCKinTemplate(): string {
  return `# STC Kinship

## Example Kinship Thread

### Identity and Purpose
- Name: example-repo
- Local role in this system: clarify how this place participates in the wider STC flow
- What this place tends / protects: name the relation, boundary, or memory being held
- What this place offers (its gifts): describe the support this place gives others

### Lineage and Relations
- Ancestors: parent repos, prior sessions, or teachings this work comes from
- Descendants: children, subdirectories, or spawned threads that depend on this relation
- Siblings: peer services or repos walking alongside this work
- Related hubs: other roots with strong relational accountability here

### Responsibilities and Boundaries
- Responsibilities: what must be cared for because this relation exists
- Reciprocity: how acknowledgment or benefit returns to those in relation
- Boundaries and NOs: what this place must protect against
- Special protocols: any sharing or editing rules that apply here

### Accountability and Change Log
- Steward(s): who tends this relation
- Review rhythm: when this kinship description should be revisited
- [YYYY-MM-DD] @stckin - captured or refined a kinship observation
`;
}

export function generateSTCTemplate(): string {
  return `# Structural Tension Chart

## Desired Outcome
What you want to create - the primary choice.

## Current Reality
Honest assessment of where you are now.

## Action Steps
- [ ] Strategic secondary choice 1
- [ ] Strategic secondary choice 2
- [ ] Strategic secondary choice 3
`;
}

/**
 * Generate a URL-safe ID from a title
 */
function generateId(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 50);
}
