import os
from flask import jsonify
import psutil
import subprocess
import numpy as np  

ls = subprocess.run(['ls', '-laha'], capture_output=True, text=True)
print(ls.stdout)
pwd = subprocess.run(['pwd'], capture_output=True, text=True)
print(pwd.stdout)