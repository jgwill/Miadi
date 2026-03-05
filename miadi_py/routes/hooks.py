"""
GET /api/hooks/list
List installed GitHub webhook hooks
"""
from fastapi import APIRouter
import os
from pathlib import Path

router = APIRouter()

def get_hooks_directory() -> str:
    """Get the directory where hooks are stored."""
    return os.path.join(os.getcwd(), ".github-hooks")

def list_hooks() -> list:
    """List all installed hooks."""
    hooks_dir = get_hooks_directory()
    if not os.path.exists(hooks_dir):
        return []
    
    hooks = []
    for item in os.listdir(hooks_dir):
        item_path = os.path.join(hooks_dir, item)
        if os.path.isfile(item_path):
            # Check if executable
            is_executable = os.access(item_path, os.X_OK)
            stat_info = os.stat(item_path)
            hooks.append({
                "name": item,
                "path": item_path,
                "executable": is_executable,
                "size": stat_info.st_size,
                "modified": stat_info.st_mtime
            })
    return hooks

@router.get("/list")
async def get_hooks_list():
    """List installed GitHub webhook hooks."""
    try:
        hooks = list_hooks()
        hooks_dir = get_hooks_directory()
        
        return {
            "hooksDirectory": hooks_dir,
            "installedHooks": hooks,
            "count": len(hooks),
            "description": "Hooks are executed when matching GitHub webhook events are received"
        }
    except Exception as e:
        return {"error": "Failed to list hooks", "message": str(e)}
