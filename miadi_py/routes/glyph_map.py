from fastapi import APIRouter, HTTPException
from datetime import datetime
import json
from pathlib import Path

router = APIRouter()

@router.get("")
async def glyph_map():
    file_path = Path(__file__).resolve().parents[2] / "data" / "GlyphMap.json"
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="GlyphMap.json not found")
    data = json.loads(file_path.read_text())
    data["timestamp"] = datetime.utcnow().isoformat()
    return data
