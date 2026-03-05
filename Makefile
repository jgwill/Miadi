# Miadi Project - Unified Build and Deployment
# ================================================

.PHONY: help build build-nodejs build-python test test-nodejs test-python clean install install-nodejs install-python dev dev-nodejs dev-python start start-nodejs start-python stop health deploy parity format lint type-check release upload upload-test bump test-release

# Default target
help: ## Show this help message
	@echo "Miadi Project - Available Commands:"
	@echo "=================================="
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

# Environment variables
NODE_PORT ?= 3333
PYTHON_PORT ?= 8000
NODE_ENV ?= development
PYTHON_ENV ?= development

# Installation targets
install: install-nodejs install-python ## Install dependencies for both implementations
	@echo "✅ All dependencies installed"

install-nodejs: ## Install Node.js dependencies
	@echo "📦 Installing Node.js dependencies..."
	npm install --legacy-peer-deps
	@echo "✅ Node.js dependencies installed"

install-python: ## Install Python dependencies and package
	@echo "📦 Installing Python dependencies..."
	pip install -e .[dev,test]
	@echo "✅ Python package installed in development mode"

# Build targets
build: build-nodejs build-python ## Build both implementations
	@echo "✅ Both implementations built successfully"

build-nodejs: ## Build Node.js application
	@echo "🔨 Building Node.js application..."
	npm run build
	@echo "✅ Node.js build complete"

build-python: ## Build Python package
	@echo "🔨 Building Python package..."
	pip install build
	python -m build
	@echo "✅ Python package built"

# Development targets
dev: ## Start both servers in development mode
	@echo "🚀 Starting development servers..."
	@make -j2 dev-nodejs dev-python

dev-nodejs: ## Start Node.js development server
	@echo "🟢 Starting Node.js dev server on port $(NODE_PORT)..."
	npm run dev

dev-python: ## Start Python development server
	@echo "🐍 Starting Python dev server on port $(PYTHON_PORT)..."
	python -m miadi_py.main --host 0.0.0.0 --port $(PYTHON_PORT) --reload

# Production targets
start: ## Start both servers in production mode
	@echo "🚀 Starting production servers..."
	@make -j2 start-nodejs start-python

start-nodejs: ## Start Node.js production server
	@echo "🟢 Starting Node.js production server..."
	npm run start &

start-python: ## Start Python production server
	@echo "🐍 Starting Python production server..."
	python -m miadi_py.main --host 0.0.0.0 --port $(PYTHON_PORT) &

# Testing targets
test: test-nodejs test-python parity ## Run all tests and parity checks
	@echo "✅ All tests completed"

test-nodejs: ## Run Node.js tests
	@echo "🧪 Running Node.js tests..."
	npm run test
	@echo "✅ Node.js tests completed"

test-python: ## Run Python tests
	@echo "🧪 Running Python tests..."
	pytest tests/test_simple.py -v
	@echo "✅ Python tests completed"

parity: ## Check feature parity between implementations
	@echo "🔍 Checking feature parity..."
	python scripts/quick-parity-check.py
	@echo "✅ Parity check completed"

# Health checks
health: ## Check health of both servers
	@echo "🏥 Checking server health..."
	@echo "Node.js Health:"
	@curl -s http://localhost:$(NODE_PORT)/api/health | jq . || echo "❌ Node.js server not responding"
	@echo "Python Health:"
	@curl -s http://localhost:$(PYTHON_PORT)/api/health | jq . || echo "❌ Python server not responding"

# Quality targets
format: ## Format code for both implementations
	@echo "🎨 Formatting code..."
	npm run format
	black miadi_py/ tests/
	isort miadi_py/ tests/
	@echo "✅ Code formatted"

lint: ## Lint code for both implementations
	@echo "🔍 Linting code..."
	npm run lint
	flake8 miadi_py/ tests/
	mypy miadi_py/
	@echo "✅ Linting completed"

# Cleanup targets
clean: ## Clean build artifacts for both implementations
	@echo "🧹 Cleaning build artifacts..."
	npm run clean
	rm -rf dist/ build/ *.egg-info/
	find . -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
	find . -type f -name "*.pyc" -delete 2>/dev/null || true
	@echo "✅ Cleanup completed"

# Stop servers
stop: ## Stop all running servers
	@echo "🛑 Stopping servers..."
	pkill -f "npm.*dev" || true
	pkill -f "next.*dev" || true
	pkill -f "python.*miadi" || true
	@echo "✅ Servers stopped"

# Deployment target
deploy: clean install build test ## Full deployment pipeline
	@echo "🚀 Deployment pipeline completed successfully!"
	@echo "Ready to deploy:"
	@echo "  - Node.js: npm run start"
	@echo "  - Python: miadi-server"

# Quick development setup
quick-start: install ## Quick setup and start development
	@echo "⚡ Quick start initiated..."
	@make dev

# Production deployment
prod-deploy: clean install build test start ## Production deployment
	@echo "🌟 Production deployment completed!"
	@make health

# Package distribution
dist: build-python ## Create distribution packages
	@echo "📦 Creating distribution packages..."
	python -m build --wheel --sdist
	@echo "✅ Distribution packages created in dist/"

# Type checking
type-check: ## Run type checking on Python code
	@echo "🔍 Running type checks..."
	mypy miadi_py/
	@echo "✅ Type checking completed"

# Release targets
bump: ## Bump Python package version
	@echo "📈 Bumping version..."
	python -c "import re; content = open('pyproject.toml').read(); version = re.search(r'version = \"([0-9.]+)\"', content).group(1); parts = version.split('.'); parts[-1] = str(int(parts[-1]) + 1); new_version = '.'.join(parts); open('pyproject.toml', 'w').write(re.sub(r'version = \"[0-9.]+\"', f'version = \"{new_version}\"', content)); print(f'✅ Bumped version to {new_version}')"

upload: build-python ## Upload package to PyPI
	@echo "📦 Publishing to PyPI..."
	pip install twine
	twine upload dist/*
	@echo "✅ Package published to PyPI"

upload-test: build-python ## Upload package to TestPyPI
	@echo "📦 Publishing to TestPyPI..."
	pip install twine
	twine upload --repository testpypi dist/*
	@echo "✅ Package published to TestPyPI"

test-release: bump clean build-python ## Test release to TestPyPI
	@set -a; [ -f $(HOME)/.env ] && . $(HOME)/.env; set +a; \
	pip install twine; \
	twine upload --repository testpypi dist/*; \
	echo "✅ Test release complete - verify at https://test.pypi.org/project/miadi/"

release: ## Full release pipeline (clean, bump, build, upload)
	@echo "🚀 Starting release pipeline..."
	@make clean
	@make bump
	@make build-python
	@make upload
	@VERSION=$$(grep -E '^\s*version\s*=' pyproject.toml | head -1 | sed -E 's/.*"([^"]+)".*/\1/'); \
	git add pyproject.toml; \
	git commit -m "v$$VERSION" || echo "No changes to commit"; \
	git tag "v$$VERSION"; \
	echo "✅ Release complete!"; \
	echo "📋 Version: v$$VERSION"; \
	echo "📋 Next steps:"; \
	echo "   - git push origin main"; \
	echo "   - git push origin v$$VERSION"; \
	echo "   - Verify at: https://pypi.org/project/miadi/" 