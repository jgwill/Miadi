#!/usr/bin/env python3
import os
import subprocess
import sys

# Simple wrapper that forwards commands to the unified Node CLI
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
NODE_SCRIPT = os.path.join(SCRIPT_DIR, 'miadi-cli.js')

cmd = ['node', NODE_SCRIPT] + sys.argv[1:]
subprocess.run(cmd)
