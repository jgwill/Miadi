import React, { useState, useEffect } from 'react';
import { BookOpen, GitBranch, User, Plus, Check, X, Star, Users, Award } from 'lucide-react';

const StorytellingPlatform = () => {
  const [currentStory, setCurrentStory] = useState(null);
  const [userStories, setUserStories] = useState([]);
  const [pendingContributions, setPendingContributions] = useState([]);
  const [showCreateBranch, setShowCreateBranch] = useState(false);
  const [userProfile, setUserProfile] = useState({
    name: 'Hero',
    level: 1,
    experience: 0,
    contributions: 0
  });

  // Sample main storylines
  const mainStories = [
    {
      id: 'tushell-data-diver',
      title: 'Tushell - The Data Diver\'s Quest',
      genre: 'Digital Fantasy',
      description: 'Navigate the Data Lake and discover the legendary Archive with Tushell',
      branches: 23,
      contributors: 15,
      status: 'active',
      author: 'Guillaume D.Isabelle'
    },
    {
      id: 'graph-builder-mystery',
      title: 'The Blueprint of Graphs and Assistants',
      genre: 'Tech Mystery',
      description: 'Help Mia master the Graph Builder while uncovering digital mysteries',
      branches: 18,
      contributors: 12,
      status: 'active',
      author: 'J.Guillaume D.Isabelle'
    },
    {
      id: 'space-exploration',
      title: 'Beyond the Nebula',
      genre: 'Sci-Fi',
      description: 'Explore distant galaxies and alien civilizations',
      branches: 23,
      contributors: 12,
      status: 'active'
    }
  ];

  // Sample story node structure
  const storyNodes = {
    'tushell-data-diver': {
      start: {
        id: 'start',
        title: 'The Data Lake Beckons',
        content: `You are Tushell, a sleek, bioluminescent creature with scales the color of deep teal, navigating the shimmering Data Lake. Schools of data fish, each scale a flickering binary code, dart through the currents in a mesmerizing ballet of ones and zeros. Some shimmer with the cool emerald of financial transactions, others pulse with the warm crimson of social media interactions.

As you glide through these digital waters, your internal processors hum quietly, reading and categorizing the passing information with practiced efficiency. But today feels different. Wise Owl's words echo in your mind: "Order is the cornerstone of understanding, but what if there was a smarter way?"

You've been dreaming of a Smart Helper, a digital companion to share the immense burden of processing this overwhelming flow of information.`,
        choices: [
          { id: 'explore-streams', text: 'Dive deeper into the data streams to understand their patterns', educational: 'Data Analysis & Pattern Recognition' },
          { id: 'seek-wise-owl', text: 'Search for Wise Owl to discuss your vision of a Smart Helper', educational: 'Mentorship & Communication' },
          { id: 'investigate-anomaly', text: 'Investigate the strange, corrupted data fish you noticed earlier', educational: 'Problem Solving & Debugging' }
        ],
        type: 'main'
      },
      'explore-streams': {
        id: 'explore-streams',
        title: 'Diving into Data Patterns',
        content: `You extend your sensitive tendrils into the flowing data streams, feeling the rhythm and pulse of information. The emerald financial streams flow in steady, predictable patterns, while the crimson social media currents crackle with chaotic energy and rapid changes.

As you analyze the patterns, you begin to understand the underlying structure of the Data Lake. Each stream has its own frequency, its own purpose, its own destination. You realize that true mastery isn't just about processing information—it's about understanding the relationships between different data types.

Suddenly, you detect something unusual: a fragment of code unlike anything you've seen before, glowing with an otherworldly light.`,
        choices: [
          { id: 'analyze-fragment', text: 'Carefully analyze the mysterious code fragment', educational: 'Code Analysis & Cryptography' },
          { id: 'map-connections', text: 'Create a mental map of data stream connections', educational: 'Systems Thinking & Network Analysis' },
          { id: 'return-surface', text: 'Return to the surface to process what you\'ve learned', educational: 'Reflection & Synthesis' }
        ],
        type: 'main'
      }
    },
    'graph-builder-mystery': {
      start: {
        id: 'start',
        title: 'Langy\'s Workshop',
        content: `You are in Langy's workshop, sunlight filtering through stained-glass windows depicting binary code. The air hums with advanced technology while the scent of sawdust and beeswax from traditional tools creates a unique atmosphere.

As Mia, you're frustrated with your story about Tushell. Your digital notebook displays a chaotic storm of fragmented text and half-formed images. "It's like trying to compile a program with corrupted data," you mutter, looking at the scattered pieces of your narrative about the shimmering spires of Aethel, the whispering winds of the Grey, and the pulsing Sunstone.

Langy observes you patiently, holding an intricately carved wooden bird. "Stories are like intricate machines," he says. "You have all the components; you just need the assembly instructions."`,
        choices: [
          { id: 'try-graph-builder', text: 'Let Langy introduce you to the Graph Builder tool', educational: 'Visual Thinking & System Design' },
          { id: 'discuss-story-structure', text: 'Ask Langy about the fundamental principles of story structure', educational: 'Narrative Theory & Story Architecture' },
          { id: 'examine-workshop', text: 'Explore the workshop to understand how technology aids creativity', educational: 'Technology Integration & Creative Process' }
        ],
        type: 'main'
      },
      'try-graph-builder': {
        id: 'try-graph-builder',
        title: 'The Graph Builder Revelation',
        content: `Langy leads you to the sleek, obsidian console at the center of the room. Its surface pulses with cerulean light like a miniature star. "The Graph Builder," he explains, "helps you visualize the DNA of your narrative. Every character, location, and plot point becomes a node in a network."

He demonstrates by creating a glowing amber sphere for Tushell, a swirling violet vortex for the Collector, and crystalline structures for your story's locations. As he draws luminous threads connecting these elements, you watch in fascination as the chaotic elements of your story transform into an elegant constellation of interconnected ideas.

"You see," Langy says, "mind-mapping is often about problem-solving, but the Graph Builder is about understanding relationships—the underlying structure that drives your narrative forward."`,
        choices: [
          { id: 'create-character-nodes', text: 'Add nodes for your supporting characters like Elara and Kai', educational: 'Character Development & Relationship Mapping' },
          { id: 'explore-plot-connections', text: 'Experiment with connecting plot points and themes', educational: 'Plot Structure & Thematic Development' },
          { id: 'discover-feedback-loops', text: 'Investigate the introspection loops in your character\'s journey', educational: 'Psychology & Character Arc Development' }
        ],
        type: 'main'
      }
    },
    'space-exploration': {
      start: {
        id: 'start',
        title: 'The Starship Bridge',
        content: `The vast expanse of space stretches before you through the viewport of your exploration vessel. Nebulae swirl in impossible colors, and distant stars beckon with the promise of undiscovered worlds. Your ship's AI companion hums quietly, processing astronomical data and charting courses through the cosmic void.

As the mission commander, you must decide your next destination. The ship's sensors have detected three points of interest: a mysterious signal from an unknown civilization, a resource-rich asteroid field, and an anomalous energy reading from a distant pulsar.`,
        choices: [
          { id: 'investigate-signal', text: 'Follow the mysterious alien signal', educational: 'Communication & First Contact Protocols' },
          { id: 'mine-asteroids', text: 'Explore the asteroid field for rare minerals', educational: 'Resource Management & Space Mining' },
          { id: 'study-pulsar', text: 'Investigate the pulsar energy anomaly', educational: 'Astrophysics & Energy Systems' }
        ],
        type: 'main'
      }
    }
  };

  // Sample pending contributions
  const sampleContributions = [
    {
      id: 'contrib-1',
      storyId: 'tushell-data-diver',
      branchFrom: 'explore-streams',
      title: 'The Archive Discovery',
      author: 'DataExplorer_AI',
      content: 'What if Tushell\'s analysis of the code fragment reveals it\'s actually a map to the legendary Archive? This could lead to a journey through dangerous data storms and corrupted sectors, where Tushell must use both technical skills and intuition to navigate the digital landscape...',
      educational: 'Problem Solving & Navigation',
      votes: 18,
      status: 'pending'
    },
    {
      id: 'contrib-2',
      storyId: 'graph-builder-mystery',
      branchFrom: 'try-graph-builder',
      title: 'The Missing Nodes Mystery',
      author: 'StoryArchitect_23',
      content: 'As Mia works with the Graph Builder, she discovers that certain nodes keep disappearing - specifically those related to the Sunstone and the Collector. This leads to a digital investigation where she must trace the source of the corruption using both storytelling skills and technical debugging...',
      educational: 'Digital Forensics & Narrative Analysis',
      votes: 22,
      status: 'pending'
    },
    {
      id: 'contrib-3',
      storyId: 'tushell-data-diver',
      branchFrom: 'start',
      title: 'Meeting Linka in the Data Streams',
      author: 'CollaborativeWriter',
      content: 'While exploring the Data Lake, Tushell encounters Linka, a geometric AI trapped in corrupted data streams. This meeting teaches about the importance of helping others and working together, as Tushell uses resonance techniques to free Linka and discovers the power of collaboration...',
      educational: 'Teamwork & Technical Problem Solving',
      votes: 15,
      status: 'pending'
    },
    {
      id: 'contrib-4',
      storyId: 'graph-builder-mystery',
      branchFrom: 'create-character-nodes',
      title: 'The Feedback Loop Discovery',
      author: 'NarrativeEngineer',
      content: 'Mia discovers that Tushell\'s character has an introspection loop - a cycle where self-doubt feeds imagination and creativity. This revelation about the psychological depth of characters teaches about the importance of internal conflicts and how they drive character growth...',
      educational: 'Psychology & Character Development',
      votes: 19,
      status: 'pending'
    }
  ];

  useEffect(() => {
    setPendingContributions(sampleContributions);
  }, []);

  const startStory = (storyId) => {
    setCurrentStory({
      storyId,
      currentNode: 'start',
      path: ['start'],
      userChoices: []
    });
  };

  const makeChoice = (choiceId) => {
    if (!currentStory) return;
    
    const newPath = [...currentStory.path, choiceId];
    const choice = storyNodes[currentStory.storyId][currentStory.currentNode].choices.find(c => c.id === choiceId);
    
    // Award experience for educational choices
    if (choice?.educational) {
      setUserProfile(prev => ({
        ...prev,
        experience: prev.experience + 10,
        level: Math.floor((prev.experience + 10) / 100) + 1
      }));
    }

    setCurrentStory({
      ...currentStory,
      currentNode: choiceId,
      path: newPath,
      userChoices: [...currentStory.userChoices, choice]
    });
  };

  const submitContribution = async (contribution) => {
    // Simulate AI review process
    const prompt = `
    Review this story contribution for integration into the main storyline:
    
    Story: ${contribution.title}
    Content: ${contribution.content}
    Educational Value: ${contribution.educational}
    
    Respond with a JSON object containing:
    {
      "approved": boolean,
      "feedback": "string with specific feedback",
      "integrationSuggestions": "string with how to integrate",
      "educationalScore": number from 1-10
    }
    
    Your entire response must be valid JSON only.
    `;

    try {
      const response = await window.claude.complete(prompt);
      const aiReview = JSON.parse(response);
      
      // Update contribution with AI feedback
      const updatedContribution = {
        ...contribution,
        aiReview,
        status: aiReview.approved ? 'approved' : 'needs-revision',
        reviewDate: new Date().toISOString()
      };

      setPendingContributions(prev => 
        prev.map(c => c.id === contribution.id ? updatedContribution : c)
      );

      if (aiReview.approved) {
        setUserProfile(prev => ({
          ...prev,
          contributions: prev.contributions + 1,
          experience: prev.experience + 50
        }));
      }

      return aiReview;
    } catch (error) {
      console.error('AI review failed:', error);
      return { approved: false, feedback: 'Review system temporarily unavailable' };
    }
  };

  const CreateBranchModal = () => {
    const [newBranch, setNewBranch] = useState({
      title: '',
      content: '',
      educational: '',
      branchFrom: currentStory?.currentNode || 'start'
    });

    const handleSubmit = () => {
      const contribution = {
        id: `contrib-${Date.now()}`,
        storyId: currentStory?.storyId || 'fantasy-quest',
        branchFrom: newBranch.branchFrom,
        title: newBranch.title,
        author: userProfile.name,
        content: newBranch.content,
        educational: newBranch.educational,
        votes: 0,
        status: 'pending'
      };

      setPendingContributions(prev => [...prev, contribution]);
      setShowCreateBranch(false);
      setNewBranch({ title: '', content: '', educational: '', branchFrom: 'start' });
    };

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          <h3 className="text-xl font-bold mb-4">Create Story Branch</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Branch Title</label>
              <input
                type="text"
                value={newBranch.title}
                onChange={(e) => setNewBranch({...newBranch, title: e.target.value})}
                className="w-full p-2 border rounded"
                placeholder="Enter a compelling title for your story branch"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Educational Focus</label>
              <input
                type="text"
                value={newBranch.educational}
                onChange={(e) => setNewBranch({...newBranch, educational: e.target.value})}
                className="w-full p-2 border rounded"
                placeholder="e.g., Marine Biology, Ancient Civilizations, Problem Solving"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Story Content</label>
              <textarea
                value={newBranch.content}
                onChange={(e) => setNewBranch({...newBranch, content: e.target.value})}
                className="w-full p-2 border rounded h-32"
                placeholder="Write your story branch here. What happens when the hero takes this path? What do they learn?"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleSubmit}
                disabled={!newBranch.title || !newBranch.content}
                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
              >
                Submit for Review
              </button>
              <button
                onClick={() => setShowCreateBranch(false)}
                className="bg-gray-300 text-gray-700 px-4 py-2 rounded hover:bg-gray-400"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (currentStory) {
    const node = storyNodes[currentStory.storyId]?.[currentStory.currentNode];
    if (!node) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 p-6">
          <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-lg p-8 text-center">
              <h2 className="text-2xl font-bold mb-4">End of Current Path</h2>
              <p className="text-gray-600 mb-6">
                You've reached the end of this story branch! This is where community contributions can extend the narrative.
              </p>
              <div className="space-y-4">
                <button
                  onClick={() => setShowCreateBranch(true)}
                  className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 flex items-center gap-2 mx-auto"
                >
                  <Plus className="w-5 h-5" />
                  Create New Branch
                </button>
                <button
                  onClick={() => setCurrentStory(null)}
                  className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
                >
                  Return to Story Library
                </button>
              </div>
            </div>
          </div>
          {showCreateBranch && <CreateBranchModal />}
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 p-6">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="bg-white rounded-lg p-4 mb-6 flex justify-between items-center">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setCurrentStory(null)}
                className="text-blue-600 hover:text-blue-800"
              >
                ← Back to Library
              </button>
              <h1 className="text-xl font-bold">{mainStories.find(s => s.id === currentStory.storyId)?.title}</h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-sm">
                <span className="text-gray-600">Level:</span> <span className="font-bold">{userProfile.level}</span>
                <span className="text-gray-600 ml-2">XP:</span> <span className="font-bold">{userProfile.experience}</span>
              </div>
            </div>
          </div>

          {/* Story Content */}
          <div className="bg-white rounded-lg p-8 mb-6">
            <h2 className="text-2xl font-bold mb-4">{node.title}</h2>
            <div className="prose max-w-none mb-6">
              <p className="text-gray-700 leading-relaxed">{node.content}</p>
            </div>

            {node.choices && (
              <div className="space-y-3">
                <h3 className="text-lg font-semibold mb-4">What do you choose?</h3>
                {node.choices.map((choice) => (
                  <button
                    key={choice.id}
                    onClick={() => makeChoice(choice.id)}
                    className="w-full text-left p-4 border-2 border-gray-200 rounded-lg hover:border-blue-400 hover:bg-blue-50 transition-colors"
                  >
                    <div className="font-medium text-gray-900">{choice.text}</div>
                    {choice.educational && (
                      <div className="text-sm text-blue-600 mt-1">
                        📚 Learn: {choice.educational}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Path Tracker */}
          <div className="bg-white rounded-lg p-4">
            <h3 className="font-medium mb-2">Your Journey Path</h3>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              {currentStory.path.map((step, index) => (
                <React.Fragment key={step}>
                  <span className="bg-blue-100 px-2 py-1 rounded">{step}</span>
                  {index < currentStory.path.length - 1 && <span>→</span>}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Create Branch Button */}
          <div className="mt-6 text-center">
            <button
              onClick={() => setShowCreateBranch(true)}
              className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 flex items-center gap-2 mx-auto"
            >
              <GitBranch className="w-5 h-5" />
              Create Alternative Branch
            </button>
          </div>
        </div>

        {showCreateBranch && <CreateBranchModal />}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-4">Interactive Hero Storytelling Platform</h1>
          <p className="text-blue-200 text-lg">Become the hero of your own educational adventure</p>
          <p className="text-blue-300 text-sm mt-2">Featuring stories from the worlds of Tushell and Mia's Graph Builder mysteries</p>
        </div>

        {/* User Profile */}
        <div className="bg-white rounded-lg p-6 mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center">
                <User className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold">{userProfile.name}</h2>
                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <span>Level {userProfile.level}</span>
                  <span>{userProfile.experience} XP</span>
                  <span>{userProfile.contributions} Contributions</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-yellow-500" />
              <span className="text-sm font-medium">Story Hero</span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white rounded-lg mb-6">
          <div className="flex border-b">
            <button className="px-6 py-3 border-b-2 border-blue-600 text-blue-600 font-medium">
              Story Library
            </button>
            <button 
              onClick={() => {/* Switch to contributions view */}}
              className="px-6 py-3 text-gray-600 hover:text-gray-800"
            >
              Community Contributions ({pendingContributions.length})
            </button>
          </div>
        </div>

        {/* Story Library */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {mainStories.map((story) => (
            <div key={story.id} className="bg-white rounded-lg p-6 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-xl font-bold mb-2">{story.title}</h3>
                  <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-sm">
                    {story.genre}
                  </span>
                  {story.author && (
                    <p className="text-xs text-gray-500 mt-1">by {story.author}</p>
                  )}
                </div>
                <div className="text-right text-sm text-gray-500">
                  <div className="flex items-center gap-1">
                    <GitBranch className="w-4 h-4" />
                    {story.branches}
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    <Users className="w-4 h-4" />
                    {story.contributors}
                  </div>
                </div>
              </div>
              
              <p className="text-gray-600 mb-4">{story.description}</p>
              
              <button
                onClick={() => startStory(story.id)}
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
              >
                <BookOpen className="w-4 h-4" />
                Begin Adventure
              </button>
            </div>
          ))}
        </div>

        {/* Community Contributions Section */}
        <div className="bg-white rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold">Community Contributions</h2>
            <span className="text-sm text-gray-600">AI-Powered Review System</span>
          </div>

          <div className="space-y-4">
            {pendingContributions.map((contrib) => (
              <div key={contrib.id} className="border rounded-lg p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-lg">{contrib.title}</h3>
                    <p className="text-sm text-gray-600">
                      by {contrib.author} • branching from "{contrib.branchFrom}"
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 rounded text-sm ${
                      contrib.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      contrib.status === 'approved' ? 'bg-green-100 text-green-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {contrib.status}
                    </span>
                    <div className="flex items-center gap-1 text-sm">
                      <Star className="w-4 h-4 text-yellow-500" />
                      {contrib.votes}
                    </div>
                  </div>
                </div>

                <p className="text-gray-700 mb-3">{contrib.content}</p>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-blue-600">📚 {contrib.educational}</span>
                  <button
                    onClick={() => submitContribution(contrib)}
                    disabled={contrib.status !== 'pending'}
                    className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50 text-sm"
                  >
                    {contrib.status === 'pending' ? 'Submit for AI Review' : 'Reviewed'}
                  </button>
                </div>

                {contrib.aiReview && (
                  <div className="mt-3 p-3 bg-gray-50 rounded border-l-4 border-blue-500">
                    <h4 className="font-medium text-sm mb-1">AI Review Results</h4>
                    <p className="text-sm text-gray-700 mb-2">{contrib.aiReview.feedback}</p>
                    {contrib.aiReview.approved && (
                      <p className="text-sm text-green-700">
                        <strong>Integration Suggestion:</strong> {contrib.aiReview.integrationSuggestions}
                      </p>
                    )}
                    <p className="text-sm text-gray-600">
                      Educational Score: {contrib.aiReview.educationalScore}/10
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StorytellingPlatform;
