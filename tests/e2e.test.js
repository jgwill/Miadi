#!/usr/bin/env node

/**
 * End-to-End Test Suite
 * Tests basic functionality of both Node.js and Python implementations
 */

const http = require('http');
const { URL } = require('url');

const NODE_BASE_URL = process.env.NODE_BASE_URL || 'http://localhost:3335';
const PYTHON_BASE_URL = 'http://localhost:8000';

class E2ETester {
    constructor() {
        this.passed = 0;
        this.failed = 0;
        this.results = [];
    }

    async makeRequest(url, method = 'GET', data = null) {
        return new Promise((resolve, reject) => {
            const parsedUrl = new URL(url);
            const options = {
                hostname: parsedUrl.hostname,
                port: parsedUrl.port,
                path: parsedUrl.pathname,
                method: method,
                timeout: 10000,
                headers: {
                    'Content-Type': 'application/json'
                }
            };

            const req = http.request(options, (res) => {
                let responseData = '';
                res.on('data', (chunk) => responseData += chunk);
                res.on('end', () => {
                    try {
                        const json = JSON.parse(responseData);
                        resolve({ status: res.statusCode, data: json });
                    } catch (e) {
                        resolve({ status: res.statusCode, data: responseData });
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

            if (data) {
                req.write(JSON.stringify(data));
            }
            req.end();
        });
    }

    async testHealthEndpoints() {
        console.log('\n🏥 Testing Health Endpoints...');
        
        try {
            const [nodeHealth, pythonHealth] = await Promise.all([
                this.makeRequest(`${NODE_BASE_URL}/api/health`),
                this.makeRequest(`${PYTHON_BASE_URL}/api/health`)
            ]);

            let passed = 0;
            
            if (nodeHealth.status === 200 && nodeHealth.data.status) {
                console.log('  ✅ Node.js health endpoint working');
                passed++;
            } else {
                console.log('  ❌ Node.js health endpoint failed');
            }

            if (pythonHealth.status === 200 && pythonHealth.data.status) {
                console.log('  ✅ Python health endpoint working');
                passed++;
            } else {
                console.log('  ❌ Python health endpoint failed');
            }

            if (passed === 2) {
                this.passed++;
                return true;
            } else {
                this.failed++;
                return false;
            }
        } catch (error) {
            console.log(`  ❌ Health test error: ${error.error || error.message}`);
            this.failed++;
            return false;
        }
    }

    async testRootEndpoints() {
        console.log('\n🏠 Testing Root Endpoints...');
        
        try {
            const [nodeRoot, pythonRoot] = await Promise.all([
                this.makeRequest(`${NODE_BASE_URL}/`),
                this.makeRequest(`${PYTHON_BASE_URL}/`)
            ]);

            let passed = 0;
            
            if (nodeRoot.status === 200) {
                console.log('  ✅ Node.js root endpoint working');
                passed++;
            } else {
                console.log('  ❌ Node.js root endpoint failed');
            }

            if (pythonRoot.status === 200 && pythonRoot.data.message) {
                console.log('  ✅ Python root endpoint working');
                passed++;
            } else {
                console.log('  ❌ Python root endpoint failed');
            }

            if (passed === 2) {
                this.passed++;
                return true;
            } else {
                this.failed++;
                return false;
            }
        } catch (error) {
            console.log(`  ❌ Root test error: ${error.error || error.message}`);
            this.failed++;
            return false;
        }
    }

    async runTests() {
        console.log('🚀 Starting E2E Tests');
        console.log('======================');
        
        await this.testHealthEndpoints();
        await this.testRootEndpoints();

        this.printSummary();
        return this.failed === 0;
    }

    printSummary() {
        console.log('\n📊 E2E Test Summary');
        console.log('====================');
        console.log(`Total Test Categories: ${this.passed + this.failed}`);
        console.log(`Passed: ${this.passed}`);
        console.log(`Failed: ${this.failed}`);
        console.log(`Success Rate: ${((this.passed / (this.passed + this.failed)) * 100).toFixed(1)}%`);

        if (this.failed === 0) {
            console.log('\n🎉 All E2E tests passed! Both implementations are working correctly.');
        } else {
            console.log('\n❌ Some E2E tests failed. Check the output above for details.');
        }
    }
}

// Run tests if called directly
if (require.main === module) {
    const tester = new E2ETester();
    tester.runTests().then(success => {
        process.exit(success ? 0 : 1);
    }).catch(error => {
        console.error('E2E test runner error:', error);
        process.exit(1);
    });
}

module.exports = E2ETester;
