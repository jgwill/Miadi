#!/usr/bin/env node
// Wrapper forwarding to the unified CLI
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const child = spawn('node', [join(__dirname, 'miadi-cli.js'), ...process.argv.slice(2)], { stdio: 'inherit' });
child.on('exit', code => process.exit(code));
