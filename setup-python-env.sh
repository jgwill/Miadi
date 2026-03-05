#!/bin/bash

# Setup script for Miadi-18 Python environment
echo "Setting up Miadi-18 Python environment..."

# Create conda environment if it doesn't exist
if ! conda env list | grep -q "Miadi-18"; then
    echo "Creating conda environment 'Miadi-18'..."
    conda create -y -n Miadi-18 python=3.11
else
    echo "Conda environment 'Miadi-18' already exists."
fi

# Activate environment and install dependencies
echo "Activating environment and installing dependencies..."
eval "$(conda shell.bash hook)"
conda activate Miadi-18

# Install Python dependencies
pip install -r requirements.txt

echo "Python environment setup complete!"
echo ""
echo "To activate the environment:"
echo "  conda activate Miadi-18"
echo ""
echo "To run the Python API server:"
echo "  python -m miadi_py.main"
echo "  # or"
echo "  uvicorn miadi_py.main:app --reload --host 0.0.0.0 --port 8000"
echo ""
echo "API will be available at:"
echo "  http://localhost:8000"
echo "  http://localhost:8000/docs (Interactive API docs)"
