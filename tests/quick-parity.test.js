#!/usr/bin/env node

/**
 * Quick Parity Test - Node.js Wrapper
 * Calls the existing Python parity checker and formats output for Node.js tests
 */

const { spawn } = require('child_process');
const path = require('path');

class QuickParityTester {
    async runTest() {
        console.log('🔍 Running Quick Feature Parity Check via Python script...');
        console.log('==========================================================');
        
        return new Promise((resolve, reject) => {
            const pythonScript = path.join(__dirname, '..', 'scripts', 'quick-parity-check.py');
            const python = spawn('python3', [pythonScript], {
                stdio: ['inherit', 'pipe', 'pipe']
            });

            let stdout = '';
            let stderr = '';

            python.stdout.on('data', (data) => {
                const output = data.toString();
                stdout += output;
                process.stdout.write(output);
            });

            python.stderr.on('data', (data) => {
                stderr += data.toString();
            });

            python.on('close', (code) => {
                if (code === 0) {
                    console.log('\n✅ Quick parity test completed successfully');
                    resolve(true);
                } else {
                    console.log('\n❌ Quick parity test failed');
                    if (stderr) {
                        console.error('Error:', stderr);
                    }
                    resolve(false);
                }
            });

            python.on('error', (err) => {
                console.error('Failed to start Python script:', err.message);
                reject(err);
            });
        });
    }
}

// Run test if called directly
if (require.main === module) {
    const tester = new QuickParityTester();
    tester.runTest().then(success => {
        process.exit(success ? 0 : 1);
    }).catch(error => {
        console.error('Quick parity test error:', error);
        process.exit(1);
    });
}

module.exports = QuickParityTester; 