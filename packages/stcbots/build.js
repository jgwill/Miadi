#!/usr/bin/env node

/**
 * build.js — Copy latest RISE specifications into package
 * Runs before npm publish to ensure specs are current
 */

const fs = require('fs');
const path = require('path');

const specsDir = path.join(__dirname, 'specs');
const rispesSourceDir = path.join(__dirname, '../../rispecs');

// Specifications to include in the package
const specsToInclude = [
  'llms-structural-tension-charts.txt',
  'llms-stc-state-machine.md',
  'coaia-narrative-integration.spec.md',
  'milestone-chart-routing.rispec.md',
];

// Ensure specs directory exists
if (!fs.existsSync(specsDir)) {
  fs.mkdirSync(specsDir, { recursive: true });
  console.log('✓ Created specs directory');
}

// Copy specs from llms folder (not rispecs)
const llmsSourceDir = path.join(__dirname, '../../llms');
let copiedCount = 0;

specsToInclude.forEach((spec) => {
  // Handle both .txt and .md files from llms folder
  const sourcePath = path.join(llmsSourceDir, spec);

  if (fs.existsSync(sourcePath)) {
    const destPath = path.join(specsDir, spec);
    fs.copyFileSync(sourcePath, destPath);
    console.log(`✓ Copied ${spec}`);
    copiedCount++;
  } else {
    console.warn(`⚠ Spec not found: ${spec}`);
  }
});

// Also look for rispecs that reference STC
const rispecFiles = fs.readdirSync(rispesSourceDir).filter((f) => f.endsWith('.md') || f.endsWith('.rispec.md'));

const stcRelevantRispecs = rispecFiles.filter((f) => {
  const content = fs.readFileSync(path.join(rispesSourceDir, f), 'utf8');
  return content.toLowerCase().includes('stc') || content.toLowerCase().includes('structural tension');
});

stcRelevantRispecs.forEach((rispec) => {
  const sourcePath = path.join(rispesSourceDir, rispec);
  const destPath = path.join(specsDir, rispec);
  fs.copyFileSync(sourcePath, destPath);
  console.log(`✓ Copied rispec: ${rispec}`);
  copiedCount++;
});

console.log(`\n✓ Build complete: ${copiedCount} specs packaged`);
