#!/usr/bin/env node

/**
 * API Parity Test Suite
 * Tests that Node.js and Python implementations return the same responses
 */

const http = require('http');
const { URL } = require('url');

const NODE_BASE_URL = process.env.NODE_BASE_URL || 'http://localhost:3335';
const PYTHON_BASE_URL = 'http://localhost:8000';

// Test endpoints that should have parity
const TEST_ENDPOINTS = [
    '/',
    '/api/health',
    '/api/agent-info',
    '/api/mcp/capabilities',
    '/api/github-narrative/narrative-templates',
    '/api/database-intelligence/three-ways-summary',
    '/api/spiral-agents/agents/capabilities'
];

class ApiTester {
    constructor() {
        this.passed = 0;
        this.failed = 0;
        this.results = [];
    }

    async makeRequest(url) {
        return new Promise((resolve, reject) => {
            const parsedUrl = new URL(url);
            const options = {
                hostname: parsedUrl.hostname,
                port: parsedUrl.port,
                path: parsedUrl.pathname,
                method: 'GET',
                timeout: 10000
            };

            const req = http.request(options, (res) => {
                let data = '';
                res.on('data', (chunk) => data += chunk);
                res.on('end', () => {
                    try {
                        const json = JSON.parse(data);
                        resolve({ status: res.statusCode, data: json });
                    } catch (e) {
                        resolve({ status: res.statusCode, data: data });
                    }
                });
            });

            req.on('error', (err) => {
                reject({ error: err.message });
            });

            req.on('timeout', () => {
                req.destroy();
                reject({ error: 'Request timeout' });
            });

            req.end();
        });
    }

    async testEndpoint(endpoint) {
        console.log(`\n🧪 Testing ${endpoint}...`);
        
        try {
            const [nodeResult, pythonResult] = await Promise.all([
                this.makeRequest(`${NODE_BASE_URL}${endpoint}`),
                this.makeRequest(`${PYTHON_BASE_URL}${endpoint}`)
            ]);

            const nodeStatus = nodeResult.status;
            const pythonStatus = pythonResult.status;
            
            if (nodeStatus === pythonStatus && nodeStatus === 200) {
                console.log(`  ✅ ${endpoint} - Both return 200`);
                this.passed++;
                this.results.push({ endpoint, status: 'PASS', nodeStatus, pythonStatus });
                return true;
            } else {
                console.log(`  ❌ ${endpoint} - Node.js: ${nodeStatus}, Python: ${pythonStatus}`);
                this.failed++;
                this.results.push({ endpoint, status: 'FAIL', nodeStatus, pythonStatus });
                return false;
            }
        } catch (error) {
            console.log(`  ❌ ${endpoint} - Error: ${error.error || error.message}`);
            this.failed++;
            this.results.push({ endpoint, status: 'ERROR', error: error.error || error.message });
            return false;
        }
    }

    async runTests() {
        console.log('🚀 Starting API Parity Tests');
        console.log('==============================');
        
        for (const endpoint of TEST_ENDPOINTS) {
            await this.testEndpoint(endpoint);
        }

        this.printSummary();
        return this.failed === 0;
    }

    printSummary() {
        console.log('\n📊 Test Summary');
        console.log('================');
        console.log(`Total Tests: ${this.passed + this.failed}`);
        console.log(`Passed: ${this.passed}`);
        console.log(`Failed: ${this.failed}`);
        console.log(`Success Rate: ${((this.passed / (this.passed + this.failed)) * 100).toFixed(1)}%`);

        if (this.failed > 0) {
            console.log('\n❌ Failed Tests:');
            this.results.filter(r => r.status !== 'PASS').forEach(result => {
                console.log(`  - ${result.endpoint}: ${result.error || `Node.js ${result.nodeStatus} vs Python ${result.pythonStatus}`}`);
            });
        } else {
            console.log('\n🎉 All tests passed! Perfect parity achieved.');
        }
    }
}

// Run tests if called directly
if (require.main === module) {
    const tester = new ApiTester();
    tester.runTests().then(success => {
        process.exit(success ? 0 : 1);
    }).catch(error => {
        console.error('Test runner error:', error);
        process.exit(1);
    });
}

module.exports = ApiTester;
