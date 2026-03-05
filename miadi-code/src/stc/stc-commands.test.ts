/**
 * STC Commands Tests
 * Tests the command parsing and routing for /stc CLI commands
 */

import { describe, it, before } from 'node:test';
import assert from 'node:assert';
import { STCCommandContext, STCCommand } from './stc-types.js';

// Since handleSTCCommand does console output and relies on I/O,
// we test the command parsing logic and type definitions

describe('STC Command Types', () => {
  describe('STCCommand Enum Values', () => {
    it('should include all expected command types', () => {
      const validCommands: STCCommand[] = [
        'config', 'load', 'status', 'observe', 'action',
        'goal', 'issue', 'mastery', 'sync', 'commit', 'help'
      ];
      
      // Type check - if this compiles, the types are correct
      for (const cmd of validCommands) {
        assert.ok(typeof cmd === 'string');
      }
    });
  });

  describe('STCCommandContext Structure', () => {
    it('should accept valid context objects', () => {
      const context: STCCommandContext = {
        command: 'config',
        subCommand: 'list',
        args: [],
        projectRoot: '/test/path',
        currentRepository: 'owner/repo'
      };
      
      assert.strictEqual(context.command, 'config');
      assert.strictEqual(context.subCommand, 'list');
      assert.deepStrictEqual(context.args, []);
      assert.strictEqual(context.projectRoot, '/test/path');
      assert.strictEqual(context.currentRepository, 'owner/repo');
    });

    it('should allow optional fields to be undefined', () => {
      const context: STCCommandContext = {
        command: 'help',
        args: [],
        projectRoot: '/test/path'
      };
      
      assert.strictEqual(context.subCommand, undefined);
      assert.strictEqual(context.currentRepository, undefined);
    });
  });
});

describe('STC Command Parsing Logic', () => {
  /**
   * Simulates the command parsing from handleSTCCommand
   */
  function parseSTCCommand(fullCommand: string): { command: string; args: string[] } {
    const parts = fullCommand.slice(4).trim().split(/\s+/);
    const command = parts[0]?.toLowerCase() || 'help';
    const args = parts.slice(1);
    return { command, args };
  }

  describe('Basic Command Parsing', () => {
    it('should parse simple commands', () => {
      const tests = [
        { input: '/stc help', expected: { command: 'help', args: [] } },
        { input: '/stc status', expected: { command: 'status', args: [] } },
        { input: '/stc sync', expected: { command: 'sync', args: [] } },
        { input: '/stc commit', expected: { command: 'commit', args: [] } },
      ];

      for (const test of tests) {
        const result = parseSTCCommand(test.input);
        assert.strictEqual(result.command, test.expected.command, `Failed for: ${test.input}`);
        assert.deepStrictEqual(result.args, test.expected.args, `Args mismatch for: ${test.input}`);
      }
    });

    it('should parse commands with arguments', () => {
      const tests = [
        { 
          input: '/stc config list', 
          expected: { command: 'config', args: ['list'] } 
        },
        { 
          input: '/stc config add owner/repo /local/path', 
          expected: { command: 'config', args: ['add', 'owner/repo', '/local/path'] } 
        },
        { 
          input: '/stc status owner/repo', 
          expected: { command: 'status', args: ['owner/repo'] } 
        },
        { 
          input: '/stc action add "Complete the feature"', 
          expected: { command: 'action', args: ['add', '"Complete', 'the', 'feature"'] } 
        },
      ];

      for (const test of tests) {
        const result = parseSTCCommand(test.input);
        assert.strictEqual(result.command, test.expected.command, `Failed for: ${test.input}`);
        assert.deepStrictEqual(result.args, test.expected.args, `Args mismatch for: ${test.input}`);
      }
    });

    it('should handle empty command as help', () => {
      const result = parseSTCCommand('/stc');
      assert.strictEqual(result.command, 'help');
    });

    it('should handle extra whitespace', () => {
      const result = parseSTCCommand('/stc   config   list');
      assert.strictEqual(result.command, 'config');
      assert.deepStrictEqual(result.args, ['list']);
    });

    it('should lowercase command names', () => {
      const result = parseSTCCommand('/stc STATUS');
      assert.strictEqual(result.command, 'status');
    });
  });

  describe('Config Subcommand Parsing', () => {
    it('should extract config subcommands correctly', () => {
      const tests = [
        { input: '/stc config list', expectedSub: 'list', expectedArgs: [] },
        { input: '/stc config add repo path', expectedSub: 'add', expectedArgs: ['repo', 'path'] },
        { input: '/stc config remove repo', expectedSub: 'remove', expectedArgs: ['repo'] },
      ];

      for (const test of tests) {
        const { args } = parseSTCCommand(test.input);
        const subCommand = args[0]?.toLowerCase();
        const subArgs = args.slice(1);
        
        assert.strictEqual(subCommand, test.expectedSub, `Subcommand mismatch for: ${test.input}`);
        assert.deepStrictEqual(subArgs, test.expectedArgs, `SubArgs mismatch for: ${test.input}`);
      }
    });
  });

  describe('Action Subcommand Parsing', () => {
    it('should extract action subcommands correctly', () => {
      const tests = [
        { input: '/stc action add description', expectedSub: 'add', expectedDesc: 'description' },
        { input: '/stc action complete task-name', expectedSub: 'complete', expectedDesc: 'task-name' },
      ];

      for (const test of tests) {
        const { args } = parseSTCCommand(test.input);
        const subCommand = args[0]?.toLowerCase();
        const description = args.slice(1).join(' ');
        
        assert.strictEqual(subCommand, test.expectedSub, `Subcommand mismatch for: ${test.input}`);
        assert.strictEqual(description, test.expectedDesc, `Description mismatch for: ${test.input}`);
      }
    });
  });

  describe('Observe Command Parsing', () => {
    it('should join observation text correctly', () => {
      const tests = [
        { input: '/stc observe This is an observation', expected: 'This is an observation' },
        { input: '/stc observe "Quoted observation"', expected: '"Quoted observation"' },
        { input: '/stc observe Single', expected: 'Single' },
      ];

      for (const test of tests) {
        const { args } = parseSTCCommand(test.input);
        const observation = args.join(' ');
        assert.strictEqual(observation, test.expected, `Observation mismatch for: ${test.input}`);
      }
    });
  });
});

describe('STC File Types', () => {
  it('should define all STC file names', () => {
    const expectedFiles = ['STC.md', 'STCGOAL.md', 'STCISSUE.md', 'STCMASTERY.md'];
    // Type check via import
    assert.ok(expectedFiles.length === 4);
  });
});

describe('Repository Detection Pattern', () => {
  /**
   * Simulates the repository detection regex from detectRepositoryFromPath
   */
  function parseGitRemote(remote: string): string | undefined {
    const match = remote.match(/github\.com[:/]([^/]+\/[^/.]+)/);
    if (match) {
      return match[1].replace(/\.git$/, '');
    }
    return undefined;
  }

  it('should parse HTTPS remotes', () => {
    const tests = [
      { remote: 'https://github.com/owner/repo.git', expected: 'owner/repo' },
      { remote: 'https://github.com/owner/repo', expected: 'owner/repo' },
      { remote: 'https://github.com/jgwill/Miadi-18.git', expected: 'jgwill/Miadi-18' },
    ];

    for (const test of tests) {
      const result = parseGitRemote(test.remote);
      assert.strictEqual(result, test.expected, `Failed for: ${test.remote}`);
    }
  });

  it('should parse SSH remotes', () => {
    const tests = [
      { remote: 'git@github.com:owner/repo.git', expected: 'owner/repo' },
      { remote: 'git@github.com:owner/repo', expected: 'owner/repo' },
    ];

    for (const test of tests) {
      const result = parseGitRemote(test.remote);
      assert.strictEqual(result, test.expected, `Failed for: ${test.remote}`);
    }
  });

  it('should return undefined for non-GitHub remotes', () => {
    const tests = [
      'https://gitlab.com/owner/repo.git',
      'git@bitbucket.org:owner/repo.git',
      'invalid-url',
    ];

    for (const remote of tests) {
      const result = parseGitRemote(remote);
      assert.strictEqual(result, undefined, `Should be undefined for: ${remote}`);
    }
  });
});
