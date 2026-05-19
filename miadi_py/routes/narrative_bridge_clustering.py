"""
Narrative bridge clustering simulation endpoints.

Traceability: jgwill/Miadi#314
"""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from ..narrative_clustering import (
    build_bucket,
    detect_gpu_capabilities,
    normalize_event,
    persist_bucket_records,
)
from ..utils import redis, validate_token

router = APIRouter()


class ClusteringSimulationRequest(BaseModel):
    events: List[Dict[str, Any]] = Field(default_factory=list)
    use_gpu: bool = False
    preferred_device: Optional[str] = None
    persist: bool = False
    window_hours: int = Field(
        default=24,
        ge=1,
        le=24,
        description="Deterministic bucket window size in hours for simulation tuning; values 1-24 are allowed, and 24 aligns day-bound routing.",
    )
    archive_path_hint: Optional[str] = None


@router.get("/capabilities")
async def get_clustering_capabilities(request: Request):
    """
    Returns clustering simulation and GPU runtime capabilities.
    """
    validate_token(request)
    capabilities = detect_gpu_capabilities()
    return {
        "contract_schema": "rispecs/narrative-clustering-314/contracts/narrative-bucket.contract.schema.json",
        "supports_gpu_semantic_simulation": capabilities.get("torch_available", False),
        "gpu_runtime": capabilities,
        "review_states": ["raw", "suggested", "review_needed", "accepted", "superseded", "archived"],
        "storage_namespace": ["ncp:bucket:*", "ncp:buckets:*", "ncp:bucket:review:queue"],
    }


@router.post("/simulate")
async def simulate_clustering(request: Request, body: ClusteringSimulationRequest):
    """
    Simulates normalized-event -> narrative bucket generation for webhook-style events.
    Optionally persists generated buckets to Redis under ncp:* keys.
    Authentication: read token is enough for simulation-only mode; writer token is
    required when `persist=true` because Redis keys are written.
    """
    # Persisting simulated buckets writes to Redis keys, so writer token is required only in that mode.
    validate_token(request, require_writer=body.persist)

    if not body.events:
        raise HTTPException(status_code=400, detail="events must contain at least one event payload")

    results: List[Dict[str, Any]] = []
    persisted: List[Dict[str, Any]] = []

    try:
        for index, raw_event in enumerate(body.events):
            archive_path = body.archive_path_hint or f"runtime:simulation:event:{index}"
            normalized_event = normalize_event(raw_event, archive_path=archive_path)
            bucket = build_bucket(
                normalized_event,
                use_gpu=body.use_gpu,
                preferred_device=body.preferred_device,
                window_hours=body.window_hours,
            )
            results.append(
                {
                    "normalized_event": normalized_event,
                    "bucket": bucket,
                }
            )

            if body.persist:
                persisted_result = await persist_bucket_records(redis, bucket)
                persisted.append(persisted_result)

        gpu = detect_gpu_capabilities(body.preferred_device)
        return {
            "processed": len(results),
            "persisted": len(persisted),
            "use_gpu_requested": body.use_gpu,
            "gpu_runtime": gpu,
            "results": results,
            "persisted_records": persisted,
        }

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed clustering simulation: {str(error)}",
        )
