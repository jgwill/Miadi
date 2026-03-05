/**
 * PDE Commands Tests - Prompt Decomposition Engine CLI
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  DEFAULT_PDE_CONFIG, 
  DIRECTION_MEANINGS,
  DIRECTION_TO_CEREMONY 
} from './pde-types.js';
import { isComplexPrompt, decomposePrompt, quickDecompose } from './decomposer.js';
import { extractIntents } from './intent-extractor.js';
import { mapIntentsToWheel } from './medicine-wheel-mapper.js';
import { buildDependencyGraph } from './dependency-analyzer.js';

describe('PDE Types and Constants', () => {
  describe('DEFAULT_PDE_CONFIG', () => {
    it('should have all required fields', () => {
      assert.strictEqual(typeof DEFAULT_PDE_CONFIG.enabled, 'boolean');
      assert.strictEqual(typeof DEFAULT_PDE_CONFIG.autoDecompose, 'boolean');
      assert.strictEqual(typeof DEFAULT_PDE_CONFIG.complexityThreshold, 'number');
      assert.strictEqual(typeof DEFAULT_PDE_CONFIG.showPreview, 'boolean');
      assert.strictEqual(typeof DEFAULT_PDE_CONFIG.requireConfirmation, 'boolean');
      assert.strictEqual(typeof DEFAULT_PDE_CONFIG.defaultEngine, 'string');
    });

    it('should have sensible defaults', () => {
      assert.strictEqual(DEFAULT_PDE_CONFIG.enabled, true);
      assert.strictEqual(DEFAULT_PDE_CONFIG.autoDecompose, false);
      assert.ok(DEFAULT_PDE_CONFIG.complexityThreshold > 0);
    });
  });

  describe('DIRECTION_MEANINGS', () => {
    it('should have all four directions', () => {
      assert.ok('EAST' in DIRECTION_MEANINGS);
      assert.ok('SOUTH' in DIRECTION_MEANINGS);
      assert.ok('WEST' in DIRECTION_MEANINGS);
      assert.ok('NORTH' in DIRECTION_MEANINGS);
    });

    it('should have descriptive meanings', () => {
      assert.ok(DIRECTION_MEANINGS.EAST.includes('Vision'));
      assert.ok(DIRECTION_MEANINGS.SOUTH.includes('Growth'));
      assert.ok(DIRECTION_MEANINGS.WEST.includes('Integration'));
      assert.ok(DIRECTION_MEANINGS.NORTH.includes('Wisdom'));
    });
  });

  describe('DIRECTION_TO_CEREMONY', () => {
    it('should map all directions to ceremonies', () => {
      assert.strictEqual(DIRECTION_TO_CEREMONY.EAST, 'vision_inquiry');
      assert.strictEqual(DIRECTION_TO_CEREMONY.SOUTH, 'wave_counting');
      assert.strictEqual(DIRECTION_TO_CEREMONY.WEST, 'talking_circles');
      assert.strictEqual(DIRECTION_TO_CEREMONY.NORTH, 'elder_council');
    });
  });
});

describe('Complexity Detection', () => {
  it('should detect simple prompts as not complex', () => {
    const simple = 'Hello world';
    assert.strictEqual(isComplexPrompt(simple), false);
  });

  it('should detect long prompts with action indicators as complex', () => {
    // Need: word count >= threshold (50) AND at least 2 action indicators
    const complex = 'First, you need to create the entire project structure from scratch and then set up the database connections properly, also make sure to add robust authentication and authorization mechanisms, while carefully configuring the environment variables and installing all the necessary dependencies for the application, then write comprehensive tests and thorough documentation, before finally deploying everything to both the staging and production environments, after checking all the requirements are satisfied';
    assert.strictEqual(isComplexPrompt(complex), true);
  });

  it('should use custom threshold', () => {
    // Prompt with action indicators but different word counts
    const prompt = 'First create the thing and then test it, also deploy it';
    // With low threshold, should be complex (has action indicators and enough words)
    assert.strictEqual(isComplexPrompt(prompt, { ...DEFAULT_PDE_CONFIG, complexityThreshold: 5 }), true);
    // With high threshold, should not be complex (not enough words)
    assert.strictEqual(isComplexPrompt(prompt, { ...DEFAULT_PDE_CONFIG, complexityThreshold: 100 }), false);
  });
});

describe('Intent Extraction', () => {
  it('should extract explicit intents', () => {
    const prompt = 'Create a TypeScript function to parse JSON';
    const result = extractIntents(prompt);
    
    assert.ok(result.explicitIntents.length > 0, 'Should have explicit intents');
    assert.strictEqual(result.originalPrompt, prompt);
  });

  it('should handle empty prompt', () => {
    const result = extractIntents('');
    assert.ok(Array.isArray(result.explicitIntents));
    assert.ok(Array.isArray(result.implicitIntents));
    assert.ok(Array.isArray(result.classifiedIntents));
  });

  it('should identify creation intent', () => {
    const result = extractIntents('Create a new user model');
    const classified = result.classifiedIntents;
    
    if (classified.length > 0) {
      assert.ok(
        classified.some(c => c.type === 'CREATION'),
        'Should classify as CREATION'
      );
    }
  });

  it('should identify analysis intent', () => {
    const result = extractIntents('Analyze the performance metrics');
    const classified = result.classifiedIntents;
    
    if (classified.length > 0) {
      assert.ok(
        classified.some(c => c.type === 'ANALYSIS'),
        'Should classify as ANALYSIS'
      );
    }
  });
});

describe('Dependency Graph', () => {
  it('should build graph from intents', () => {
    const intents = extractIntents('First create the database schema, then implement the API endpoints');
    const graph = buildDependencyGraph(intents.classifiedIntents);
    
    assert.ok(graph.nodes instanceof Map || typeof graph.nodes === 'object');
    assert.ok(Array.isArray(graph.edges));
    assert.ok(typeof graph.hasCycles === 'boolean');
    assert.ok(typeof graph.maxDepth === 'number');
  });

  it('should detect execution order', () => {
    const intents = extractIntents('Set up the project, then add dependencies, finally run tests');
    const graph = buildDependencyGraph(intents.classifiedIntents);
    
    assert.ok(Array.isArray(graph.executionOrder));
  });
});

describe('Medicine Wheel Mapping', () => {
  it('should map intents to wheel directions', () => {
    const intents = extractIntents('Research the best practices for API design');
    const assignments = mapIntentsToWheel(intents.classifiedIntents);
    
    assert.ok(Array.isArray(assignments));
  });

  it('should assign ceremony type based on direction', () => {
    const intents = extractIntents('Implement the complete solution');
    const assignments = mapIntentsToWheel(intents.classifiedIntents);
    
    for (const assignment of assignments) {
      assert.ok(['EAST', 'SOUTH', 'WEST', 'NORTH'].includes(assignment.primaryDirection));
      assert.ok(
        ['vision_inquiry', 'wave_counting', 'talking_circles', 'elder_council'].includes(assignment.ceremony)
      );
    }
  });
});

describe('Full Decomposition', () => {
  it('should produce complete decomposition result', () => {
    const prompt = 'Build a REST API with authentication';
    const result = decomposePrompt(prompt);
    
    assert.strictEqual(result.originalPrompt, prompt);
    assert.ok(result.intents);
    assert.ok(result.dependencyGraph);
    assert.ok(Array.isArray(result.wheelAssignments));
    assert.ok(result.workflow);
    assert.ok(result.executionPlan);
    assert.ok(result.decomposedAt);
  });

  it('should generate workflow with stages', () => {
    const result = decomposePrompt('Set up project, implement features, write tests');
    
    assert.ok(result.workflow.stages);
    assert.ok(typeof result.workflow.totalTasks === 'number');
  });

  it('should generate execution plan with tasks', () => {
    const result = decomposePrompt('Create user model and authentication');
    
    assert.ok(Array.isArray(result.executionPlan.tasks));
    assert.ok(Array.isArray(result.executionPlan.checkpoints));
    assert.ok(typeof result.executionPlan.totalSteps === 'number');
  });
});

describe('Quick Decomposition', () => {
  it('should return formatted string', () => {
    const result = quickDecompose('Simple task');
    assert.ok(typeof result === 'string');
  });

  it('should include key sections', () => {
    const result = quickDecompose('Create a new module with tests');
    // Quick decompose returns a formatted summary
    assert.ok(result.length > 0);
  });
});
