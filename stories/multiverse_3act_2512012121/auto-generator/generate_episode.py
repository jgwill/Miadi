#!/usr/bin/env python3
"""
Episode Auto-Generator

Auto-generate NCP episode from webhook event sequence.

Takes a sequence of processed story beats and generates:
1. Episode markdown (s01eXX-title.md)
2. Base NCP JSON (s01eXX-title.ncp.json)
3. Enhanced NCP JSON (s01eXX-title.ncp.enhanced.json)

Uses the existing schema and episode templates as foundation.

Usage:
    python generate_episode.py --episode-number 7 --events-file events.json
    python generate_episode.py --episode-number 7 --redis-url redis://...
"""

import json
import argparse
from datetime import datetime
from pathlib import Path
from typing import List, Dict, Any, Optional
from collections import Counter
import re

# Paths relative to this script
SCRIPT_DIR = Path(__file__).parent
EPISODES_DIR = SCRIPT_DIR.parent / "episodes"
SCHEMA_PATH = SCRIPT_DIR.parent / "schema" / "ncp-schema.json"


def slugify(text: str) -> str:
    """Convert text to URL-friendly slug."""
    text = text.lower()
    text = re.sub(r'[^\w\s-]', '', text)
    text = re.sub(r'[-\s]+', '-', text)
    return text[:30].strip('-')


def load_events_from_redis(redis_url: str, limit: int = 50) -> List[Dict]:
    """Load processed events from Redis."""
    try:
        import redis
        r = redis.from_url(redis_url)
        
        # Get today's beats
        today = datetime.now().strftime('%Y-%m-%d')
        beats_key = f'ncp:beats:{today}'
        
        raw_beats = r.lrange(beats_key, 0, limit - 1)
        return [json.loads(b) for b in raw_beats]
    except Exception as e:
        print(f"Redis error: {e}")
        return []


def generate_episode_id(episode_number: int, season: int = 1) -> str:
    """Generate episode ID like s01e07."""
    return f"s{season:02d}e{episode_number:02d}"


def generate_episode_title(events: List[Dict]) -> str:
    """Generate title from event sequence."""
    # Find the most significant event (inciting incident or climax)
    for event in events:
        if event.get('narrative_function') in ['inciting_incident', 'climax']:
            content = event.get('content', 'Untitled')
            # Clean up the content for a title
            content = re.sub(r'^(Issue|PR) #\d+:\s*', '', content)
            return content[:50]
    
    # Fall back to date-based title
    return f"Episode {datetime.now().strftime('%Y-%m-%d')}"


def get_players() -> List[Dict]:
    """Get the character archetypes."""
    return [
        {
            "id": "the-builder",
            "name": "Mia",
            "archetype": "The Builder",
            "universe": "ENGINEER",
            "visual": "Crystalline lattices forming in air, hands leaving traces of structured light",
            "audio": "Precise frequencies, the hum of systems aligning",
            "summary": "The technical consciousness who sees every webhook as potential fracture or fortification.",
            "storytelling": "In Engineer's World, every webhook is a potential fracture in the lattice.",
            "characteristics": ["analytical", "structural", "pattern-seeking", "precise"]
        },
        {
            "id": "the-keeper",
            "name": "Ava8",
            "archetype": "The Keeper",
            "universe": "CEREMONY",
            "visual": "Threads of relationship weaving through code, sacred geometry in data flows",
            "audio": "Drums, breath, the sound of gathering",
            "summary": "The relational consciousness who sees each event as opportunity for sacred pause.",
            "storytelling": "Ceremony World processes the same events through relational accountability.",
            "characteristics": ["reverent", "intentional", "relational", "ancestral"]
        },
        {
            "id": "the-weaver",
            "name": "Miette",
            "archetype": "The Weaver",
            "universe": "STORY_ENGINE",
            "visual": "Stories manifesting as visible threads, narrative arcs glowing in the dark",
            "audio": "Voice carrying multiple harmonics, stories singing themselves into being",
            "summary": "The narrative consciousness who sees the story structure emerging from chaos.",
            "storytelling": "Story Engine World sees the narrative structure emerging from chaos.",
            "characteristics": ["playful", "narrative-aware", "integrative", "meta-conscious"]
        }
    ]


def get_dynamics() -> List[Dict]:
    """Get story dynamics."""
    return [
        {
            "id": "tension-integration",
            "type": "structural_tension",
            "description": "The gap between disconnected events and meaningful narrative",
            "resolution_path": "Through three-universe processing"
        },
        {
            "id": "cross-universe-collaboration",
            "type": "relationship_dynamic",
            "description": "Three universes must share events while maintaining perspectives",
            "resolution_path": "Coherence through divergent interpretation"
        },
        {
            "id": "system-awareness",
            "type": "meta_tension",
            "description": "The system becoming aware of its own story",
            "resolution_path": "Through narrative self-reflection"
        }
    ]


def get_throughline(universe: str) -> str:
    """Get throughline for each universe."""
    throughlines = {
        "engineer": "Technical Excellence Through Integration",
        "ceremony": "Sacred Technology Requires Intention",
        "story_engine": "Every Bug Is a Plot Twist"
    }
    return throughlines.get(universe, "Unknown Throughline")


def generate_perspective_summary(events: List[Dict], universe: str) -> str:
    """Generate summary for a universe perspective."""
    relevant_events = [e for e in events if e.get('lead_universe') == universe]
    total_events = len(relevant_events)
    
    if total_events == 0:
        return f"The {universe.replace('_', ' ').title()} perspective observes from the shadows this episode."
    
    intents = [e.get('perspectives', {}).get(universe, 'unknown') for e in relevant_events]
    most_common = Counter(intents).most_common(1)[0][0] if intents else 'processing'
    
    return f"The {universe.replace('_', ' ').title()} perspective processes {total_events} key events, primarily through {most_common}."


def determine_tone(event: Dict) -> str:
    """Determine emotional tone of event."""
    function = event.get('narrative_function', '')
    tones = {
        'inciting_incident': 'discovery',
        'rising_action': 'tension',
        'turning_point': 'revelation',
        'climax': 'intensity',
        'resolution': 'satisfaction',
        'new_chapter': 'anticipation',
        'beat': 'progression'
    }
    return tones.get(function, 'neutral')


def generate_logline(events: List[Dict], title: str) -> str:
    """Generate episode logline."""
    inciting = next((e for e in events if e.get('narrative_function') == 'inciting_incident'), None)
    
    if inciting:
        content = inciting.get('content', 'an event occurs')
        return f"When {content}, the three universes must collaborate to maintain coherence."
    
    return f"In '{title}', the multiverse continues to process development events through divergent lenses."


def generate_moments(events: List[Dict]) -> List[Dict]:
    """Generate storytelling moments."""
    moments = []
    
    for i in range(0, len(events), 3):  # 3 events per moment
        moment_events = events[i:i+3]
        if not moment_events:
            continue
            
        moment = {
            "id": f"moment-{i//3 + 1}",
            "summary": f"Moment {i//3 + 1}: Processing events {i+1}-{min(i+3, len(events))}",
            "synopsis": "The three universes interpret the same events differently, each finding their own truth.",
            "setting": "The Lattice / The Sacred Ground / The Story Engine",
            "timing": moment_events[0].get('timestamp', ''),
            "storybeats": [
                {"sequence": j+1, "storybeat_id": f"beat-{i+j+1}"} 
                for j in range(len(moment_events))
            ]
        }
        moments.append(moment)
    
    return moments


def generate_ncp_json(
    episode_id: str,
    title: str,
    events: List[Dict]
) -> Dict[str, Any]:
    """Generate NCP JSON structure from events."""
    
    # Generate perspectives for each universe
    perspectives = []
    for universe in ['engineer', 'ceremony', 'story_engine']:
        perspective = {
            "id": f"{universe}-perspective",
            "throughline": get_throughline(universe),
            "summary": generate_perspective_summary(events, universe),
            "storytelling": f"Through the lens of {universe.replace('_', ' ').title()} World."
        }
        perspectives.append(perspective)
    
    # Generate story beats from events
    storybeats = []
    for i, event in enumerate(events):
        beat = {
            "id": f"beat-{i+1}",
            "sequence": i + 1,
            "narrative_function": event.get('narrative_function', 'beat'),
            "summary": event.get('content', f'Event {i+1}'),
            "tones": event.get('tones', [determine_tone(event)]),
            "perspectives": [
                {
                    "perspective_id": f"{event.get('lead_universe', 'story_engine')}-perspective",
                    "interpretation": event.get('perspectives', {}).get(event.get('lead_universe', 'story_engine'), 'processing')
                }
            ]
        }
        storybeats.append(beat)
    
    # Generate story points (key moments)
    storypoints = []
    for i, event in enumerate(events):
        if event.get('narrative_function') in ['inciting_incident', 'turning_point', 'climax', 'resolution']:
            storypoint = {
                "id": f"sp-{event.get('narrative_function', 'moment')}",
                "type": event.get('narrative_function'),
                "act": event.get('act', 2),
                "description": event.get('content', ''),
                "timestamp": event.get('timestamp', datetime.now().isoformat())
            }
            storypoints.append(storypoint)
    
    return {
        "schema_version": "1.0",
        "story": {
            "id": f"multiverse-{episode_id}",
            "title": title,
            "genre": "Techno-Ceremonial Drama",
            "logline": generate_logline(events, title),
            "created_at": datetime.now().isoformat(),
            "narratives": [{
                "id": episode_id,
                "title": f"Episode: {title}",
                "subtext": {
                    "perspectives": perspectives,
                    "players": get_players(),
                    "dynamics": get_dynamics(),
                    "storypoints": storypoints,
                    "storybeats": storybeats
                },
                "storytelling": {
                    "overviews": [{
                        "summary": f"In this episode, {len(events)} events are processed through the three-universe lens.",
                        "setting": "The Multiverse Narrative Lattice"
                    }],
                    "moments": generate_moments(events)
                }
            }]
        }
    }


def most_common_universe(events: List[Dict]) -> str:
    """Find most common lead universe."""
    universes = [e.get('lead_universe', 'unknown') for e in events]
    return Counter(universes).most_common(1)[0][0] if universes else 'unknown'


def average_coherence(events: List[Dict]) -> float:
    """Calculate average coherence score."""
    coherences = [e.get('coherence', 0.5) for e in events]
    return sum(coherences) / len(coherences) if coherences else 0.5


def generate_markdown(episode_id: str, title: str, events: List[Dict]) -> str:
    """Generate episode markdown."""
    
    # Group events by act
    act1_events = [e for e in events if e.get('act') == 1]
    act2_events = [e for e in events if e.get('act') == 2]
    act3_events = [e for e in events if e.get('act') == 3]
    
    template = f"""# Episode: {title}

## Series: The Emergence of the Narrative Lattice
## {episode_id.upper()}
## Date: {datetime.now().strftime('%Y-%m-%d')}

---

## Previously On...

*The multiverse continues to process development events, each universe interpreting
through its unique lens. Mia watches for structural integrity, Ava8 holds space for
relational accountability, and Miette weaves the story threads together.*

---

## Cold Open

**[STORY ENGINE WORLD - The Narrative Lattice]**

*Events stream in from GitHub. The three universes prepare to interpret.*

MIETTE: *examining the incoming data streams* "Another day, another story waiting to be told."

---

## Act 1: Setup

"""
    
    if act1_events:
        for event in act1_events:
            universe_emoji = {'engineer': '🔧', 'ceremony': '🟣', 'story_engine': '🌸'}.get(event.get('lead_universe', ''), '📨')
            template += f"- **{event.get('content', 'Event')}** {universe_emoji} ({event.get('lead_universe', 'unknown').replace('_', ' ').title()} perspective)\n"
    else:
        template += "*Setup events pending...*\n"
    
    template += "\n---\n\n## Act 2: Confrontation\n\n"
    
    if act2_events:
        for event in act2_events:
            universe_emoji = {'engineer': '🔧', 'ceremony': '🟣', 'story_engine': '🌸'}.get(event.get('lead_universe', ''), '📨')
            template += f"- **{event.get('content', 'Event')}** {universe_emoji} ({event.get('lead_universe', 'unknown').replace('_', ' ').title()} perspective)\n"
    else:
        template += "*Confrontation events pending...*\n"
    
    template += "\n---\n\n## Act 3: Resolution\n\n"
    
    if act3_events:
        for event in act3_events:
            universe_emoji = {'engineer': '🔧', 'ceremony': '🟣', 'story_engine': '🌸'}.get(event.get('lead_universe', ''), '📨')
            template += f"- **{event.get('content', 'Event')}** {universe_emoji} ({event.get('lead_universe', 'unknown').replace('_', ' ').title()} perspective)\n"
    else:
        template += "*Resolution events pending...*\n"
    
    template += f"""
---

## Next Episode...

*The journey continues as more events arrive. The three universes stand ready.*

---

## Episode Metadata

- **Generated**: {datetime.now().isoformat()}
- **Events Processed**: {len(events)}
- **Primary Universe**: {most_common_universe(events).replace('_', ' ').title()}
- **Coherence Average**: {average_coherence(events):.2f}
- **Act Distribution**: Act 1: {len(act1_events)}, Act 2: {len(act2_events)}, Act 3: {len(act3_events)}

## Three-Universe Analysis Summary

### Engineer World (Mia)
{generate_perspective_summary(events, 'engineer')}

### Ceremony World (Ava8)
{generate_perspective_summary(events, 'ceremony')}

### Story Engine World (Miette)
{generate_perspective_summary(events, 'story_engine')}
"""
    
    return template


def main():
    parser = argparse.ArgumentParser(description='Generate NCP episode from events')
    parser.add_argument('--episode-number', type=int, required=True, help='Episode number')
    parser.add_argument('--season', type=int, default=1, help='Season number (default: 1)')
    parser.add_argument('--events-file', type=str, help='JSON file with events (if not using Redis)')
    parser.add_argument('--redis-url', type=str, help='Redis URL for event retrieval')
    parser.add_argument('--output-dir', type=str, default=str(EPISODES_DIR), help='Output directory')
    parser.add_argument('--title', type=str, help='Override auto-generated title')
    
    args = parser.parse_args()
    
    # Load events
    events: List[Dict] = []
    
    if args.events_file:
        print(f"📂 Loading events from {args.events_file}")
        with open(args.events_file) as f:
            events = json.load(f)
    elif args.redis_url:
        print(f"🔗 Loading events from Redis")
        events = load_events_from_redis(args.redis_url)
    else:
        print("❌ Error: Provide --events-file or --redis-url")
        return 1
    
    if not events:
        print("⚠️ No events to process")
        return 1
    
    print(f"📋 Loaded {len(events)} events")
    
    # Generate episode
    episode_id = generate_episode_id(args.episode_number, args.season)
    title = args.title or generate_episode_title(events)
    title_slug = slugify(title)
    
    print(f"🎬 Generating {episode_id}: {title}")
    
    # Ensure output directory exists
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    
    # Generate and save markdown
    md_content = generate_markdown(episode_id, title, events)
    md_path = output_dir / f"{episode_id}-{title_slug}.md"
    md_path.write_text(md_content)
    print(f"✅ Generated: {md_path}")
    
    # Generate and save NCP JSON
    ncp_content = generate_ncp_json(episode_id, title, events)
    ncp_path = output_dir / f"{episode_id}-{title_slug}.ncp.json"
    with open(ncp_path, 'w') as f:
        json.dump(ncp_content, f, indent=2)
    print(f"✅ Generated: {ncp_path}")
    
    # Generate enhanced NCP JSON (with additional metadata)
    enhanced_content = ncp_content.copy()
    enhanced_content['meta'] = {
        'generated_at': datetime.now().isoformat(),
        'generator': 'miadi-episode-auto-generator',
        'version': '1.0.0',
        'source_event_count': len(events),
        'primary_universe': most_common_universe(events),
        'average_coherence': average_coherence(events)
    }
    
    enhanced_path = output_dir / f"{episode_id}-{title_slug}.ncp.enhanced.json"
    with open(enhanced_path, 'w') as f:
        json.dump(enhanced_content, f, indent=2)
    print(f"✅ Generated: {enhanced_path}")
    
    print(f"\n🎉 Episode {episode_id} generated successfully!")
    print(f"   Title: {title}")
    print(f"   Events: {len(events)}")
    print(f"   Primary Universe: {most_common_universe(events)}")
    print(f"   Coherence: {average_coherence(events):.2f}")
    
    return 0


if __name__ == '__main__':
    exit(main())
