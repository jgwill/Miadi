.PHONY: clean dist publish bump

VERSION_PART ?= patch

clean:
	rm -rf build dist *.egg-info

bump:
	python scripts/bump_version.py $(VERSION_PART)

generate_dist: clean
        python -m pip install --upgrade build twine
        python -m build

dist: generate_dist

publish: dist
	twine upload --repository-url https://test.pypi.org/legacy/ dist/*
