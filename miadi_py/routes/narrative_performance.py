from fastapi import APIRouter, Request, HTTPException, Query
from fastapi.responses import JSONResponse
from datetime import datetime
from enum import Enum
from typing import Optional, Dict, Any, List
import uuid
import time
from ..utils import redis, validate_token

router = APIRouter()

class PerformanceMode(str, Enum):
    SOFT_RITUAL = "soft_ritual"
    EMOTIONAL_STORYTELLING = "emotional_storytelling"
    TECHNICAL_EPIC = "technical_epic"
    AGENT_PERSONA_ADAPTIVE = "agent_persona_adaptive"  # Enhanced for agent clarity

class AVENSection(str, Enum):
    BREATH = "breath"
    VOICE = "voice"
    VISUAL_PRESENCE = "visual_presence"

class NarrativeSegment:
    def __init__(self, id: str, content: str, section: AVENSection, type: str = "regular", 
                 agent_hints: Optional[Dict[str, Any]] = None):
        self.id = id
        self.content = content
        self.section = section
        self.type = type  # "regular", "glyphic", "agent_cue", "transition"
        self.agent_hints = agent_hints or {}

class NarrativeStructure:
    def __init__(self):
        self.sections = {
            AVENSection.BREATH: [],
            AVENSection.VOICE: [],
            AVENSection.VISUAL_PRESENCE: []
        }
        self.glyphic_moments = []
        self.agent_cues = []  # Enhanced for agent clarity
        self.total_segments = 0

class EnhancedTextProcessor:
    """Enhanced text processor with improved agent clarity"""
    
    def analyze_narrative_structure(self, text: str, persona_context: Optional[str] = None) -> Dict[str, Any]:
        """Analyzes narrative structure with enhanced agent understanding"""
        try:
            if not isinstance(text, str):
                return self._create_error_structure("Text must be a string")
            
            structure = NarrativeStructure()
            
            # Enhanced section parsing with agent context
            sections = self._split_into_sections(text)
            
            for section_name, content in sections.items():
                section = AVENSection(section_name)
                segments = self._split_into_segments(content, section, persona_context)
                structure.sections[section] = segments
                
                # Enhanced classification
                glyphic_moments = [s for s in segments if s.type == "glyphic"]
                agent_cues = [s for s in segments if s.type == "agent_cue"]
                
                structure.glyphic_moments.extend(glyphic_moments)
                structure.agent_cues.extend(agent_cues)
                structure.total_segments += len(segments)
            
            return {
                "sections": {k.value: [self._segment_to_dict(s) for s in v] 
                           for k, v in structure.sections.items()},
                "glyphic_moments": [self._segment_to_dict(s) for s in structure.glyphic_moments],
                "agent_cues": [self._segment_to_dict(s) for s in structure.agent_cues],
                "total_segments": structure.total_segments,
                "analysis_metadata": {
                    "persona_context": persona_context,
                    "processing_timestamp": datetime.utcnow().isoformat(),
                    "agent_clarity_enhancements": True
                }
            }
            
        except Exception as error:
            return self._create_error_structure(f"Analysis error: {str(error)}")
    
    def _split_into_sections(self, text: str) -> Dict[str, str]:
        """Enhanced section splitting with better pattern recognition"""
        sections = {
            AVENSection.BREATH: "",
            AVENSection.VOICE: "",
            AVENSection.VISUAL_PRESENCE: ""
        }
        
        # Enhanced regex patterns for better section detection
        import re
        
        # More flexible section markers
        breath_pattern = r'(?:##?\s*(?:Breath|BREATH|breathing|Breathing))\s*\n(.*?)(?=##?\s*(?:Voice|VOICE|Visual|VISUAL)|$)'
        voice_pattern = r'(?:##?\s*(?:Voice|VOICE|speaking|Speaking))\s*\n(.*?)(?=##?\s*(?:Breath|BREATH|Visual|VISUAL)|$)'
        visual_pattern = r'(?:##?\s*(?:Visual|VISUAL|Presence|PRESENCE|Visual Presence))\s*\n(.*?)(?=##?\s*(?:Breath|BREATH|Voice|VOICE)|$)'
        
        breath_match = re.search(breath_pattern, text, re.DOTALL | re.IGNORECASE)
        voice_match = re.search(voice_pattern, text, re.DOTALL | re.IGNORECASE)
        visual_match = re.search(visual_pattern, text, re.DOTALL | re.IGNORECASE)
        
        if breath_match:
            sections[AVENSection.BREATH] = breath_match.group(1).strip()
        if voice_match:
            sections[AVENSection.VOICE] = voice_match.group(1).strip()
        if visual_match:
            sections[AVENSection.VISUAL_PRESENCE] = visual_match.group(1).strip()
        
        # Fallback: if no sections found, put all content in BREATH
        if not any(sections.values()):
            sections[AVENSection.BREATH] = text.strip()
        
        return sections
    
    def _split_into_segments(self, content: str, section: AVENSection, persona_context: Optional[str] = None) -> List[NarrativeSegment]:
        """Enhanced segment splitting with agent cue detection"""
        if not content:
            return []
        
        # Split by paragraphs and enhanced delimiters
        import re
        paragraphs = re.split(r'\n\s*\n|\n---\n|\n\*\*\*\n', content)
        paragraphs = [p.strip() for p in paragraphs if p.strip()]
        
        segments = []
        for i, paragraph in enumerate(paragraphs):
            segment_type = self._classify_segment(paragraph, persona_context)
            agent_hints = self._extract_agent_hints(paragraph, section, persona_context)
            
            segment = NarrativeSegment(
                id=f"{section.value}-{i}",
                content=paragraph,
                section=section,
                type=segment_type,
                agent_hints=agent_hints
            )
            segments.append(segment)
        
        return segments
    
    def _classify_segment(self, paragraph: str, persona_context: Optional[str] = None) -> str:
        """Enhanced segment classification for agent clarity"""
        import re
        
        # Agent cue patterns (enhanced)
        agent_patterns = [
            r'\[agent[:\s]',  # [agent: instruction]
            r'\{persona[:\s]',  # {persona: hint}
            r'<voice[:\s]',   # <voice: guidance>
            r'@\w+',          # @persona
            r'#agent',        # #agent directive
        ]
        
        # Glyphic moment patterns (enhanced)
        glyphic_patterns = [
            r'\*\*.*?\*\*',   # **bold**
            r'_.*?_',         # _italic_
            r'`.*?`',         # `code`
            r'!\[.*?\]',      # ![image]
            r'>\s',           # > blockquote
            r'#{1,6}\s',      # # headers
        ]
        
        # Transition patterns
        transition_patterns = [
            r'\.\.\.+',       # ellipsis
            r'---+',          # horizontal rule
            r'~~~+',          # section break
            r'\*\*\*+',       # asterisk break
        ]
        
        paragraph_lower = paragraph.lower()
        
        # Check for agent cues first
        for pattern in agent_patterns:
            if re.search(pattern, paragraph, re.IGNORECASE):
                return "agent_cue"
        
        # Check for transitions
        for pattern in transition_patterns:
            if re.search(pattern, paragraph):
                return "transition"
        
        # Check for glyphic moments
        for pattern in glyphic_patterns:
            if re.search(pattern, paragraph):
                return "glyphic"
        
        # Enhanced persona-specific classification
        if persona_context:
            persona_lower = persona_context.lower()
            if any(word in paragraph_lower for word in ['technical', 'code', 'system'] if 'tech' in persona_lower):
                return "technical_focus"
            elif any(word in paragraph_lower for word in ['feel', 'emotion', 'heart'] if 'emotion' in persona_lower):
                return "emotional_focus"
        
        return "regular"
    
    def _extract_agent_hints(self, paragraph: str, section: AVENSection, persona_context: Optional[str] = None) -> Dict[str, Any]:
        """Extract hints for better agent understanding"""
        hints = {
            "section_emphasis": section.value,
            "word_count": len(paragraph.split()),
            "estimated_read_time": len(paragraph.split()) / 180,  # ~180 WPM average
            "contains_questions": "?" in paragraph,
            "contains_commands": any(word in paragraph.lower() for word in ['must', 'should', 'need', 'require']),
            "emotional_markers": [],
            "technical_markers": []
        }
        
        # Emotional markers
        emotional_words = ['feel', 'emotion', 'heart', 'soul', 'love', 'joy', 'sad', 'angry', 'peaceful']
        technical_words = ['system', 'code', 'algorithm', 'process', 'data', 'function', 'method', 'api']
        
        paragraph_lower = paragraph.lower()
        hints["emotional_markers"] = [word for word in emotional_words if word in paragraph_lower]
        hints["technical_markers"] = [word for word in technical_words if word in paragraph_lower]
        
        # Persona-specific hints
        if persona_context:
            hints["persona_relevance"] = self._calculate_persona_relevance(paragraph, persona_context)
        
        return hints
    
    def _calculate_persona_relevance(self, paragraph: str, persona_context: str) -> float:
        """Calculate how relevant this paragraph is to the given persona"""
        # Simple relevance scoring based on keyword overlap
        paragraph_words = set(paragraph.lower().split())
        persona_words = set(persona_context.lower().split())
        
        if not persona_words:
            return 0.5
        
        overlap = len(paragraph_words.intersection(persona_words))
        return min(overlap / len(persona_words), 1.0)
    
    def _segment_to_dict(self, segment: NarrativeSegment) -> Dict[str, Any]:
        """Convert segment to dictionary for JSON serialization"""
        return {
            "id": segment.id,
            "content": segment.content,
            "section": segment.section.value,
            "type": segment.type,
            "agent_hints": segment.agent_hints
        }
    
    def _create_error_structure(self, error_message: str) -> Dict[str, Any]:
        """Create error structure for failed analysis"""
        return {
            "sections": {
                AVENSection.BREATH.value: [{
                    "id": "error-breath",
                    "content": error_message,
                    "section": AVENSection.BREATH.value,
                    "type": "error",
                    "agent_hints": {"error": True}
                }],
                AVENSection.VOICE.value: [],
                AVENSection.VISUAL_PRESENCE.value: []
            },
            "glyphic_moments": [],
            "agent_cues": [],
            "total_segments": 1,
            "analysis_metadata": {
                "error": error_message,
                "processing_timestamp": datetime.utcnow().isoformat()
            }
        }

# Initialize text processor
text_processor = EnhancedTextProcessor()

@router.get("")
async def get_performance_session(request: Request, sessionId: str = Query(...)):
    """Get performance session details"""
    validate_token(request)
    
    try:
        session = await redis.get(f"performance:session:{sessionId}")
        if not session:
            raise HTTPException(status_code=404, detail=f"Performance session {sessionId} not found")
        
        return {"session": session}
    
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error retrieving session: {str(error)}")

@router.post("")
async def create_performance_session(request: Request, payload: dict):
    """Create new performance session with enhanced agent clarity"""
    validate_token(request, require_writer=True)
    
    try:
        narrative_key = payload.get("narrativeKey")
        if not narrative_key:
            raise HTTPException(status_code=400, detail="Missing required field: narrativeKey")
        
        # Enhanced session creation with agent context
        session_id = f"performance:{uuid.uuid4().hex}"
        persona_context = payload.get("personaContext")  # Enhanced: agent persona context
        
        session = {
            "sessionId": session_id,
            "narrativeKey": narrative_key,
            "mode": payload.get("mode", PerformanceMode.EMOTIONAL_STORYTELLING.value),
            "currentSection": AVENSection.BREATH.value,
            "currentSegmentId": None,
            "progress": 0,
            "customSettings": {
                "voiceIntensity": payload.get("voiceIntensity", 50),
                "musicalPresence": payload.get("musicalPresence", 50),
                "breathingCadence": payload.get("breathingCadence", 50),
                "agentClarity": payload.get("agentClarity", 75)  # Enhanced: agent clarity setting
            },
            "personaContext": persona_context,  # Enhanced: store persona context
            "status": "initializing",
            "createdAt": datetime.utcnow().isoformat(),
            "updatedAt": datetime.utcnow().isoformat(),
            "agentEnhancements": {  # Enhanced: agent-specific metadata
                "clarityMode": True,
                "personaAdaptive": bool(persona_context),
                "version": "2.0"
            }
        }
        
        # Store session with TTL
        await redis.set(f"performance:session:{session_id}", session, ex=3600 * 24)  # 24 hour TTL
        
        return {
            "message": "Enhanced performance session created with agent clarity",
            "session": session
        }
    
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error creating session: {str(error)}")
