"""
Narrative Beats Retrieval Endpoint
Retrieves story beats from Redis with filtering and pagination support
Provides Python parity with app/api/narrative-bridge/beats/route.ts
"""

from fastapi import APIRouter, HTTPException, Query
from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta
from ..utils import redis
import json

router = APIRouter()


class StoryBeat:
    """Story beat structure."""
    def __init__(self, data: Dict[str, Any]):
        self.id = data.get("id", "")
        self.event_id = data.get("event_id", "")
        self.timestamp = data.get("timestamp", "")
        self.sequence = int(data.get("sequence", 0))
        self.narrative_function = data.get("narrative_function", "")
        self.act = int(data.get("act", 0))
        self.phase = data.get("phase", "")
        self.summary = data.get("summary", "")
        self.perspectives = data.get("perspectives", {})
        self.lead_universe = data.get("lead_universe", "")
        self.coherence = float(data.get("coherence", 0))
        self.content = data.get("content", "")
        self.tones = data.get("tones", [])
        self.characters = data.get("characters", [])
        self.metadata = data.get("metadata", {})

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "event_id": self.event_id,
            "timestamp": self.timestamp,
            "sequence": self.sequence,
            "narrative_function": self.narrative_function,
            "act": self.act,
            "phase": self.phase,
            "summary": self.summary,
            "perspectives": self.perspectives,
            "lead_universe": self.lead_universe,
            "coherence": self.coherence,
            "content": self.content,
            "tones": self.tones,
            "characters": self.characters,
            "metadata": self.metadata
        }


def parse_beat(beat_json: Any) -> Optional[Dict[str, Any]]:
    """Parse beat from JSON string or object."""
    try:
        if isinstance(beat_json, dict):
            return beat_json
        elif isinstance(beat_json, str):
            return json.loads(beat_json)
        return None
    except:
        return None


def parse_beat_hash(beat_hash: Dict[str, str]) -> Optional[Dict[str, Any]]:
    """Parse beat from Redis hash."""
    try:
        result = dict(beat_hash)
        
        # Parse JSON fields
        for field in ["perspectives", "tones", "characters", "metadata"]:
            if isinstance(result.get(field), str):
                result[field] = json.loads(result[field])
        
        # Parse numeric fields
        if "sequence" in result:
            result["sequence"] = int(result["sequence"])
        if "act" in result:
            result["act"] = int(result["act"])
        if "coherence" in result:
            result["coherence"] = float(result["coherence"])
        
        return result
    except:
        return None


async def get_beats_for_date_range(start_date: datetime, end_date: datetime) -> List[Dict[str, Any]]:
    """Get all beats for a date range."""
    beats = []
    current_date = start_date
    
    # Try to get beats from daily lists first
    while current_date <= end_date:
        date_key = current_date.strftime("%Y-%m-%d")
        beats_list_key = f"ncp:beats:{date_key}"
        
        try:
            beat_jsons = await redis.lrange(beats_list_key, 0, -1)
            
            if beat_jsons:
                for beat_json in beat_jsons:
                    beat = parse_beat(beat_json)
                    if beat:
                        beats.append(beat)
        except Exception as e:
            print(f"Error fetching beats for {date_key}: {e}")
        
        current_date += timedelta(days=1)
    
    # If no beats found in daily lists, scan for individual beat hashes
    if not beats:
        try:
            beat_keys = await redis.keys("ncp:beat:*")
            
            for key in beat_keys or []:
                try:
                    beat_hash = await redis.hgetall(key)
                    if beat_hash:
                        beat = parse_beat_hash(beat_hash)
                        if beat:
                            # Filter by date range
                            beat_timestamp = beat.get("timestamp", "")
                            if beat_timestamp:
                                beat_date = datetime.fromisoformat(beat_timestamp.replace("Z", "+00:00"))
                                if start_date <= beat_date <= end_date:
                                    beats.append(beat)
                except Exception as e:
                    print(f"Error fetching beat hash {key}: {e}")
        except Exception as e:
            print(f"Error scanning beat keys: {e}")
    
    return beats


async def get_beat_by_id(beat_id: str) -> Optional[Dict[str, Any]]:
    """Get a single beat by ID."""
    try:
        beat_hash = await redis.hgetall(f"ncp:beat:{beat_id}")
        
        if not beat_hash:
            return None
        
        return parse_beat_hash(beat_hash)
    except Exception as e:
        print(f"Error fetching beat {beat_id}: {e}")
        return None


def filter_beats(
    beats: List[Dict[str, Any]],
    universe: Optional[str] = None,
    act: Optional[int] = None,
    narrative_function: Optional[str] = None
) -> List[Dict[str, Any]]:
    """Filter beats by criteria."""
    filtered = beats[:]
    
    if universe:
        filtered = [b for b in filtered if b.get("lead_universe") == universe]
    
    if act is not None:
        filtered = [b for b in filtered if b.get("act") == act]
    
    if narrative_function:
        filtered = [b for b in filtered if b.get("narrative_function") == narrative_function]
    
    return filtered


@router.get("")
async def get_beats(
    beatId: Optional[str] = Query(None, description="Specific beat ID"),
    startDate: Optional[str] = Query(None, description="Start date (ISO format)"),
    endDate: Optional[str] = Query(None, description="End date (ISO format)"),
    universe: Optional[str] = Query(None, description="Filter by universe: engineer|ceremony|story_engine"),
    act: Optional[int] = Query(None, description="Filter by act: 1|2|3"),
    narrativeFunction: Optional[str] = Query(None, description="Filter by narrative function"),
    limit: int = Query(50, ge=1, le=100, description="Results per page"),
    offset: int = Query(0, ge=0, description="Offset for pagination")
):
    """
    GET /api/narrative-bridge/beats
    Retrieves story beats with filtering and pagination
    """
    try:
        # Check if requesting a specific beat
        if beatId:
            beat = await get_beat_by_id(beatId)
            if not beat:
                raise HTTPException(
                    status_code=404,
                    detail={"error": "Beat not found", "beatId": beatId}
                )
            return {"beat": beat}
        
        # Default date range: last 7 days
        end = datetime.fromisoformat(endDate) if endDate else datetime.utcnow()
        start = datetime.fromisoformat(startDate) if startDate else (end - timedelta(days=7))
        
        # Get beats for date range
        beats = await get_beats_for_date_range(start, end)
        
        # Apply filters
        beats = filter_beats(beats, universe=universe, act=act, narrative_function=narrativeFunction)
        
        # Sort by timestamp (most recent first)
        beats.sort(key=lambda b: b.get("timestamp", ""), reverse=True)
        
        # Get total count before pagination
        total_count = len(beats)
        
        # Apply pagination
        paginated_beats = beats[offset:offset + limit]
        
        return {
            "beats": paginated_beats,
            "total": total_count,
            "limit": limit,
            "offset": offset,
            "filters": {
                "startDate": start.isoformat(),
                "endDate": end.isoformat(),
                "universe": universe,
                "act": act,
                "narrativeFunction": narrativeFunction
            }
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={"error": "Failed to retrieve beats", "details": str(e)}
        )
