import os

# llnt add type hints to this function
def read_config(path):
    with open(path) as f:
        return f.read()

#llnt use pathlib instead of os.path
def list_files(directory):
    return os.listdir(directory)
