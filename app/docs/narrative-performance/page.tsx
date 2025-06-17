"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export default function NarrativePerformanceDocumentation() {
  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="bg-gradient-to-r from-purple-600 to-indigo-600 p-8 rounded-xl">
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">Narrative Performance Magic</h1>
            <p className="text-xl text-purple-100 max-w-3xl">
              Transform written narratives into immersive audio performances with customizable emotional modulation
            </p>
          </div>
        </div>

        {/* Overview */}
        <section className="mb-12">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">What is Narrative Performance?</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 mb-4">
                The Narrative Performance feature transforms written narratives into immersive audio experiences by
                analyzing the emotional content of text and generating appropriate voice modulation and musical
                accompaniment.
              </p>
              <p className="text-gray-700 mb-4">
                Built on the AVEN Invocation Template (Breath, Voice, and Visual Presence), this system creates
                performances that respect the natural rhythm and emotional flow of storytelling.
              </p>

              <h3 className="text-xl font-medium text-purple-800 mt-6 mb-4">AVEN Template Components</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                  <h4 className="font-medium text-blue-800 mb-2">Breath</h4>
                  <p className="text-sm text-gray-700">
                    The opening section that establishes atmosphere and sets the emotional tone.
                  </p>
                </div>
                <div className="bg-pink-50 p-4 rounded-lg border border-pink-100">
                  <h4 className="font-medium text-pink-800 mb-2">Voice</h4>
                  <p className="text-sm text-gray-700">
                    The main narrative content, including dialogue and action sequences.
                  </p>
                </div>
                <div className="bg-amber-50 p-4 rounded-lg border border-amber-100">
                  <h4 className="font-medium text-amber-800 mb-2">Visual Presence</h4>
                  <p className="text-sm text-gray-700">
                    Descriptive elements that create vivid imagery and sensory experiences.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Performance Modes */}
        <section className="mb-12">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Performance Modes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                  <h3 className="text-xl font-medium text-blue-800 mb-2">Very Soft Ritual Mode</h3>
                  <p className="text-gray-700">
                    A meditative, whispered delivery with extended pauses and minimal musical accompaniment. Ideal for
                    personal meditation, deep listening, and contemplative narratives.
                  </p>
                </div>

                <div className="p-4 bg-pink-50 rounded-lg border border-pink-100">
                  <h3 className="text-xl font-medium text-pink-800 mb-2">Emotional Storytelling Mode</h3>
                  <p className="text-gray-700">
                    Dramatic, varied tones with dynamic emotional range and responsive musical accompaniment. Perfect
                    for immersive narrative experiences, character-driven stories, and emotional journeys.
                  </p>
                </div>

                <div className="p-4 bg-amber-50 rounded-lg border border-amber-100">
                  <h3 className="text-xl font-medium text-amber-800 mb-2">Technical Epic Mode</h3>
                  <p className="text-gray-700">
                    Steady, solemn, grand delivery with orchestral accompaniment. Suitable for formal presentations,
                    documentation, technical narratives, and epic storytelling.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Architecture */}
        <section className="mb-12">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">System Architecture</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-gradient-to-r from-purple-100 to-indigo-100 p-6 rounded-lg border border-purple-200 mb-6">
                <h3 className="text-lg font-medium text-purple-800 mb-4">Architecture Overview</h3>
                <p className="text-gray-700 mb-4">
                  The Narrative Performance system follows a layered architecture with clear separation of concerns:
                </p>
                <ul className="list-disc list-inside space-y-2 text-gray-700">
                  <li>
                    <strong>API Layer</strong>: RESTful endpoints for client interaction
                  </li>
                  <li>
                    <strong>Service Layer</strong>: Core business logic for text processing and performance
                    orchestration
                  </li>
                  <li>
                    <strong>Storage Layer</strong>: Redis-based persistence for narratives and performance sessions
                  </li>
                  <li>
                    <strong>Integration Layer</strong>: Connections to workflow system for audio generation
                  </li>
                  <li>
                    <strong>UI Layer</strong>: React components for user interaction
                  </li>
                </ul>
              </div>

              <h3 className="text-xl font-medium text-purple-800 mb-4">Core Components</h3>
              <div className="space-y-4">
                <div className="p-4 bg-purple-50 rounded-lg">
                  <h4 className="font-medium text-purple-800 mb-2">Text Processor</h4>
                  <p className="text-gray-700">
                    The TextProcessor analyzes narrative content to identify AVEN sections, emotional markers, and
                    glyphic moments. It segments the text into performable units with timing information.
                  </p>
                </div>

                <div className="p-4 bg-indigo-50 rounded-lg">
                  <h4 className="font-medium text-indigo-800 mb-2">Performance Orchestrator</h4>
                  <p className="text-gray-700">
                    The PerformanceOrchestrator coordinates the entire performance process, managing sessions,
                    triggering audio generation, and handling transitions between narrative sections.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Narrative Keys */}
        <section className="mb-12">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Narrative Keys</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 mb-4">
                Each performance session requires a
                <code className="mx-1">narrativeKey</code> to bind your text to a
                persistent context. Generate keys using your project structure
                or a session-specific identifier.
              </p>
              <p className="text-gray-700 mb-4">
                Example key:
                <code className="mx-1">Workspace.owner.repo:FILE.narrative</code>
              </p>
              <pre className="bg-gray-100 p-3 rounded-md text-sm">{`{
  "narrativeKey": "Workspace.jgwill.jgtml:PRODUCTION_TRADING_GUIDE.narrative",
  "text": "<raw document text>"
}`}</pre>
              <p className="text-gray-700">
                Omitting <code className="mx-1">narrativeKey</code> will result in
                a <code>400</code> error.
              </p>
            </CardContent>
          </Card>
        </section>
        {/* Cross-Persona Workflows */}
        <section className="mb-12">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Cross-Persona Workflow</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 mb-4">Reuse the same <code className="mx-1">narrativeKey</code> across personas to share context.</p>
              <p className="text-gray-700 mb-4">Example: Mia synthesizes a document and Seraphine references the same key to weave poetry.</p>
            </CardContent>
          </Card>
        </section>


        {/* API Reference */}
        <section className="mb-12">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">API Reference</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="p-4 border rounded-lg">
                  <h3 className="text-lg font-medium text-purple-800 mb-2">Create Performance Session</h3>
                  <div className="bg-gray-50 p-3 rounded-md text-sm mb-4">
                    <code>POST /api/narrative-performance</code>
                  </div>
                  <p className="text-gray-700">Creates a new performance session for a narrative stored in Redis.</p>
                </div>

                <div className="p-4 border rounded-lg">
                  <h3 className="text-lg font-medium text-purple-800 mb-2">Initialize Performance</h3>
                  <div className="bg-gray-50 p-3 rounded-md text-sm mb-4">
                    <code>POST /api/narrative-performance/initialize</code>
                  </div>
                  <p className="text-gray-700">
                    Initializes a performance session by analyzing the narrative structure and preparing for playback.
                  </p>
                </div>

                <div className="p-4 border rounded-lg">
                  <h3 className="text-lg font-medium text-purple-800 mb-2">Update Status</h3>
                  <div className="bg-gray-50 p-3 rounded-md text-sm mb-4">
                    <code>POST /api/narrative-performance/update-status</code>
                  </div>
                  <p className="text-gray-700">
                    Updates the playback status of a performance session (play, pause, stop).
                  </p>
                </div>

                <div className="p-4 border rounded-lg">
                  <h3 className="text-lg font-medium text-purple-800 mb-2">Update Settings</h3>
                  <div className="bg-gray-50 p-3 rounded-md text-sm mb-4">
                    <code>POST /api/narrative-performance/update-settings</code>
                  </div>
                  <p className="text-gray-700">Updates the custom settings for a performance session.</p>
                </div>

                <div className="p-4 border rounded-lg">
                  <h3 className="text-lg font-medium text-purple-800 mb-2">Transition Between Sections</h3>
                  <div className="bg-gray-50 p-3 rounded-md text-sm mb-4">
                    <code>POST /api/narrative-performance/transition</code>
                  </div>
                  <p className="text-gray-700">Transitions the performance to a specific AVEN section.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Components */}
        <section className="mb-12">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">UI Components</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-8">
                <div>
                  <h3 className="text-xl font-medium text-purple-800 mb-4">NarrativePerformanceControls</h3>
                  <div className="bg-white p-4 rounded-lg border border-gray-200 mb-4">
                    <p className="text-gray-700 mb-3">
                      A React component for controlling playback and adjusting performance settings.
                    </p>
                    <p className="text-sm text-gray-600">
                      Located in: <code>app/components/narrative-performance-controls.tsx</code>
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-medium text-purple-800 mb-4">NarrativePerformancePage</h3>
                  <div className="bg-white p-4 rounded-lg border border-gray-200 mb-4">
                    <p className="text-gray-700 mb-3">
                      A full page component for creating and managing narrative performances.
                    </p>
                    <p className="text-sm text-gray-600">
                      Located in: <code>app/narrative-performance/page.tsx</code>
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Roadmap */}
        <section className="mb-12">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Development Roadmap</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-8">
                <div className="bg-gradient-to-r from-purple-50 to-indigo-50 p-6 rounded-lg border border-purple-100">
                  <h3 className="text-xl font-medium text-purple-800 mb-4">Current Status</h3>
                  <p className="text-gray-700 mb-4">
                    The Narrative Performance system currently has the core infrastructure in place, including:
                  </p>
                  <ul className="list-disc list-inside space-y-2 text-gray-700 mb-4">
                    <li>API routes for creating and managing performance sessions</li>
                    <li>Text processing for analyzing narrative structure</li>
                    <li>Performance orchestration for coordinating the performance process</li>
                    <li>UI components for user interaction</li>
                    <li>Integration with Redis for data storage</li>
                    <li>Integration with the workflow system for event handling</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-medium text-purple-800 mb-6">Development Phases</h3>

                  <div className="space-y-6">
                    <div className="p-4 bg-green-100 rounded-lg border border-green-200">
                      <h4 className="font-medium text-green-800 mb-2">Phase 1: Core Infrastructure (Completed)</h4>
                      <ul className="list-disc list-inside space-y-1 text-gray-700 text-sm">
                        <li>API routes for performance management</li>
                        <li>Text processing for narrative structure analysis</li>
                        <li>Performance orchestration</li>
                        <li>Redis integration for data storage</li>
                        <li>Workflow system integration</li>
                        <li>Basic UI components</li>
                      </ul>
                    </div>

                    <div className="p-4 bg-amber-100 rounded-lg border border-amber-200">
                      <h4 className="font-medium text-amber-800 mb-2">Phase 2: Audio Generation (In Progress)</h4>
                      <ul className="list-disc list-inside space-y-1 text-gray-700 text-sm">
                        <li>Integration with text-to-speech services</li>
                        <li>Voice modulation based on emotional markers</li>
                        <li>Dynamic musical generation</li>
                        <li>Ambient sound effects</li>
                        <li>Audio mixing and mastering</li>
                        <li>Streaming audio playback</li>
                      </ul>
                    </div>

                    <div className="p-4 bg-blue-100 rounded-lg border border-blue-200">
                      <h4 className="font-medium text-blue-800 mb-2">Phase 3: Enhanced Text Analysis (Planned)</h4>
                      <ul className="list-disc list-inside space-y-1 text-gray-700 text-sm">
                        <li>Advanced emotional marker detection using NLP</li>
                        <li>Character voice differentiation</li>
                        <li>Improved glyphic moment detection</li>
                        <li>Sentiment analysis for more nuanced performance</li>
                        <li>Narrative arc detection for dynamic pacing</li>
                      </ul>
                    </div>

                    <div className="p-4 bg-purple-100 rounded-lg border border-purple-200">
                      <h4 className="font-medium text-purple-800 mb-2">Phase 4: Advanced Features (Future)</h4>
                      <ul className="list-disc list-inside space-y-1 text-gray-700 text-sm">
                        <li>Interactive performances with audience participation</li>
                        <li>Collaborative storytelling with multiple authors</li>
                        <li>Performance sharing and embedding</li>
                        <li>Performance analytics and insights</li>
                        <li>Custom voice and music libraries</li>
                        <li>Visual accompaniment generation</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-green-50 to-teal-50 p-6 rounded-lg border border-green-100">
                  <h3 className="text-xl font-medium text-green-800 mb-4">Get Involved</h3>
                  <p className="text-gray-700 mb-4">
                    The Narrative Performance system is an evolving project, and we welcome contributions and feedback.
                  </p>
                  <div className="mt-6">
                    <Link href="/narrative-performance">
                      <Button className="bg-green-600 text-white hover:bg-green-700">Try the Performance Studio</Button>
                    </Link>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  )
}
