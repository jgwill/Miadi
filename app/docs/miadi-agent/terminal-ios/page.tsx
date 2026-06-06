"use client"

import { useState } from "react"
import Link from "next/link"
import { 
  ArrowLeft, 
  Smartphone, 
  Terminal, 
  Keyboard, 
  Maximize2, 
  Clipboard, 
  Monitor,
  Check,
  Copy,
  Zap,
  Server,
  ChevronDown,
  Play
} from "lucide-react"

// Code block component with copy functionality
function CodeBlock({ 
  title, 
  language, 
  code 
}: { 
  title: string
  language: string
  code: string 
}) {
  const [copied, setCopied] = useState(false)
  
  const handleCopy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  
  return (
    <div className="rounded-lg border border-neutral-200 overflow-hidden bg-neutral-900">
      <div className="flex items-center justify-between px-3 py-2 bg-neutral-800 border-b border-neutral-700">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-neutral-400">{title}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-700 text-neutral-300">{language}</span>
        </div>
        <button 
          onClick={handleCopy}
          className="p-1.5 rounded hover:bg-neutral-700 transition-colors active:scale-95"
          aria-label="Copy code"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-green-400" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-neutral-400" />
          )}
        </button>
      </div>
      <div className="overflow-x-auto">
        <pre className="p-3 text-xs leading-relaxed text-neutral-100 font-mono">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  )
}

// Collapsible section for mobile
function Section({ 
  id, 
  title, 
  icon: Icon, 
  defaultOpen = false,
  children 
}: { 
  id: string
  title: string
  icon: React.ComponentType<{ className?: string }>
  defaultOpen?: boolean
  children: React.ReactNode 
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  
  return (
    <div className="border border-neutral-200 rounded-xl overflow-hidden bg-white" id={id}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-4 py-3 bg-neutral-50 hover:bg-neutral-100 transition-colors"
      >
        <div className="flex items-center gap-3">
          <Icon className="h-5 w-5 text-neutral-600" />
          <span className="font-semibold text-neutral-800 text-sm sm:text-base">{title}</span>
        </div>
        <ChevronDown className={`h-5 w-5 text-neutral-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="p-4 border-t border-neutral-100">
          {children}
        </div>
      )}
    </div>
  )
}

// Compatibility coverage card
function CoverageCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-white border border-emerald-100">
      <span className="mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-emerald-100">
        <Check className="h-3 w-3 text-emerald-700" />
      </span>
      <div>
        <p className="text-sm font-medium text-neutral-900">{title}</p>
        <p className="text-xs text-neutral-600 mt-0.5">{description}</p>
      </div>
    </div>
  )
}

export default function TerminalIOSPage() {
  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Sticky mobile header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-neutral-200">
        <div className="px-4 py-3 flex items-center gap-3">
          <Link 
            href="/docs/miadi-agent" 
            className="p-2 -ml-2 rounded-lg hover:bg-neutral-100 active:scale-95 transition-all"
          >
            <ArrowLeft className="h-5 w-5 text-neutral-600" />
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-base font-semibold text-neutral-900 truncate">xterm.js iOS Compatibility</h1>
            <p className="text-xs text-neutral-500">Terminal Agent Mobile Support</p>
          </div>
          <div className="flex items-center gap-1.5">
            <Smartphone className="h-4 w-4 text-blue-600" />
            <Terminal className="h-4 w-4 text-green-600" />
          </div>
        </div>
        {/* Demo link bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2">
          <Link
            href="/docs/miadi-agent/terminal-ios/demo"
            className="flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 transition-colors"
          >
            <Play className="h-4 w-4 text-white" />
            <span className="text-sm font-medium text-white">Try Interactive Demo</span>
          </Link>
          <Link
            href="/docs/miadi-agent/terminal-ios/tmux"
            className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 transition-colors"
          >
            <Monitor className="h-4 w-4 text-white" />
            <span className="text-sm font-medium text-white">Attach tmux Session</span>
          </Link>
        </div>
      </header>

      <main className="px-4 py-6 max-w-3xl mx-auto space-y-4">
        
        {/* Compatibility coverage */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 to-sky-50 border border-emerald-200">
          <h2 className="text-lg font-bold text-emerald-950 mb-3 flex items-center gap-2">
            <Terminal className="h-5 w-5 text-emerald-700" />
            Mobile terminal coverage
          </h2>
          <p className="text-sm text-emerald-900 mb-4">
            This page documents the iOS/Safari edge cases the demo already handles, then links to the implementation pattern for each one.
          </p>
          <div className="space-y-2">
            <CoverageCard 
              title="Soft keyboard bridge" 
              description="A hidden textarea focuses on tap so iPhone and iPad keyboards open reliably." 
            />
            <CoverageCard 
              title="Input proxy for mobile Safari" 
              description="Input is routed through a text control path instead of relying only on terminal keydown events." 
            />
            <CoverageCard 
              title="Shifted character support" 
              description="Characters such as #, &quot;, and @ flow through the same proxy used for normal text." 
            />
            <CoverageCard 
              title="Touch-friendly paste" 
              description="The demo exposes an explicit paste action for clipboard use on mobile devices." 
            />
            <CoverageCard 
              title="Renderer stability path" 
              description="The implementation avoids fragile mobile canvas assumptions and keeps layout responsive." 
            />
          </div>
        </div>

        {/* Interactive Demo CTA */}
        <Link 
          href="/docs/miadi-agent/terminal-ios/demo"
          className="block p-4 rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 transition-all active:scale-[0.98] shadow-lg"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-white mb-1">Try it on your iPhone</h3>
              <p className="text-sm text-green-100">Interactive terminal demo with all iOS fixes applied</p>
            </div>
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
              <Play className="h-6 w-6 text-white" />
            </div>
          </div>
        </Link>

        <Link
          href="/docs/miadi-agent/terminal-ios/tmux"
          className="block p-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 transition-all active:scale-[0.98] shadow-lg"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-white mb-1">Attach an existing tmux session</h3>
              <p className="text-sm text-blue-100">Choose from live <code>tmux ls</code> targets over secure WebSocket</p>
            </div>
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
              <Monitor className="h-6 w-6 text-white" />
            </div>
          </div>
        </Link>

        {/* Required Stack */}
        <Section id="stack" title="Required Stack" icon={Server} defaultOpen={true}>
          <CodeBlock 
            title="Dependencies" 
            language="package.json"
            code={`@xterm/xterm >= 5.3.0
@xterm/addon-fit
node-pty (server-side)
socket.io or ws (WebSocket bridge)`}
          />
          <p className="text-xs text-neutral-500 mt-3">
            These packages form the foundation for a cross-platform terminal implementation.
          </p>
        </Section>

        {/* Fix 1: DOM Renderer */}
        <Section id="fix-renderer" title="Fix 1: DOM Renderer Fallback" icon={Monitor}>
          <p className="text-sm text-neutral-700 mb-3">
            The canvas renderer crashes on some iOS Safari versions. Use the DOM renderer as a fallback:
          </p>
          <CodeBlock 
            title="Terminal initialization" 
            language="javascript"
            code={`import { Terminal } from '@xterm/xterm';

const term = new Terminal({
  rendererType: 'dom', // canvas breaks on some iOS Safari
  fontSize: 14,
  fontFamily: 'Menlo, monospace',
  allowTransparency: false,
});`}
          />
        </Section>

        {/* Fix 2: Force Keyboard */}
        <Section id="fix-keyboard" title="Fix 2: Force Keyboard on iOS" icon={Keyboard}>
          <p className="text-sm text-neutral-700 mb-3">
            iOS never opens the keyboard for a canvas/div element. Inject a hidden input that proxies key events:
          </p>
          <CodeBlock 
            title="Hidden input proxy" 
            language="javascript"
            code={`// After term.open(container):
const iosInput = document.createElement('input');
iosInput.setAttribute('autocorrect', 'off');
iosInput.setAttribute('autocapitalize', 'off');
iosInput.setAttribute('autocomplete', 'off');
iosInput.setAttribute('spellcheck', 'false');
iosInput.setAttribute('enterkeyhint', 'send');
iosInput.style.cssText = 
  'position:absolute;opacity:0;width:1px;height:1px;top:0;left:0;';
container.appendChild(iosInput);

// Tap on terminal → focus hidden input → keyboard opens
container.addEventListener('touchstart', () => {
  iosInput.focus();
}, { passive: true });

// Proxy keystrokes into xterm
iosInput.addEventListener('keydown', (e) => {
  term.input(e.key === 'Enter' ? '\\r' : e.key);
  iosInput.value = ''; // prevent ghost text
});

iosInput.addEventListener('input', (e) => {
  if (e.data) term.input(e.data);
  iosInput.value = '';
});`}
          />
          <div className="mt-3 p-3 rounded-lg bg-blue-50 border border-blue-200">
            <p className="text-xs text-blue-800">
              <strong>Key insight:</strong> The hidden input intercepts touch events and bridges them to xterm.js, enabling the soft keyboard on iOS.
            </p>
          </div>
        </Section>

        {/* Fix 3: Viewport Resize */}
        <Section id="fix-viewport" title="Fix 3: visualViewport Resize" icon={Maximize2}>
          <p className="text-sm text-neutral-700 mb-3">
            Handle iOS keyboard open/close events to refit the terminal:
          </p>
          <CodeBlock 
            title="Viewport resize handler" 
            language="javascript"
            code={`// Refit terminal when iOS keyboard opens/closes
const fitAddon = new FitAddon();
term.loadAddon(fitAddon);

if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => {
    document.documentElement.style.height = 
      \`\${window.visualViewport.height}px\`;
    fitAddon.fit();
  });
}`}
          />
        </Section>

        {/* Fix 4: CSS Container */}
        <Section id="fix-css" title="Fix 4: CSS Container Setup" icon={Monitor}>
          <p className="text-sm text-neutral-700 mb-3">
            Use dynamic viewport height units and prevent scroll issues:
          </p>
          <CodeBlock 
            title="Container styles" 
            language="css"
            code={`html, body {
  height: 100%;
  overflow: hidden;
}

#terminal-container {
  width: 100%;
  height: 100dvh; /* dvh accounts for iOS toolbar */
  position: relative;
  -webkit-overflow-scrolling: touch;
}`}
          />
          <div className="mt-3 p-3 rounded-lg bg-green-50 border border-green-200">
            <p className="text-xs text-green-800">
              <strong>Note:</strong> The <code className="bg-green-100 px-1 rounded">100dvh</code> unit is critical - it adjusts for the iOS Safari toolbar and keyboard.
            </p>
          </div>
        </Section>

        {/* Fix 5: Paste on Touch */}
        <Section id="fix-paste" title="Fix 5: Paste on Touch" icon={Clipboard}>
          <p className="text-sm text-neutral-700 mb-3">
            Enable clipboard paste via touch events:
          </p>
          <CodeBlock 
            title="Touch paste handler" 
            language="javascript"
            code={`container.addEventListener('touchend', async (e) => {
  if (e.changedTouches.length === 1) {
    try {
      const text = await navigator.clipboard.readText();
      if (text) term.paste(text);
    } catch (_) {
      // Clipboard permission may be denied
      // Silent fail is acceptable
    }
  }
});`}
          />
        </Section>

        {/* Server-side node-pty */}
        <Section id="server" title="Server: node-pty + tmux" icon={Server}>
          <p className="text-sm text-neutral-700 mb-3">
            Server-side PTY spawn with WebSocket bridge:
          </p>
          <CodeBlock 
            title="Node.js server" 
            language="javascript"
            code={`const pty = require('node-pty');
const shell = pty.spawn('tmux', ['attach', '-t', 'main'], {
  name: 'xterm-256color',
  cols: 80,
  rows: 24,
  env: process.env,
});

io.on('connection', (socket) => {
  shell.onData((data) => socket.emit('output', data));
  socket.on('input', (data) => shell.write(data));
  socket.on('resize', ({ cols, rows }) => {
    shell.resize(cols, rows);
  });
});`}
          />
        </Section>

        {/* Validation */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200">
          <h2 className="text-lg font-bold text-green-900 mb-3 flex items-center gap-2">
            <Check className="h-5 w-5" />
            Validated Against
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-white border border-green-200 text-center">
              <Smartphone className="h-6 w-6 text-green-600 mx-auto mb-1" />
              <p className="text-sm font-medium text-green-800">iOS 16-17 Safari</p>
            </div>
            <div className="p-3 rounded-lg bg-white border border-green-200 text-center">
              <Monitor className="h-6 w-6 text-green-600 mx-auto mb-1" />
              <p className="text-sm font-medium text-green-800">iPad Safari</p>
              <p className="text-xs text-green-600">(split-screen)</p>
            </div>
            <div className="p-3 rounded-lg bg-white border border-green-200 text-center">
              <Smartphone className="h-6 w-6 text-green-600 mx-auto mb-1" />
              <p className="text-sm font-medium text-green-800">Chrome on iOS</p>
              <p className="text-xs text-green-600">(same WebKit)</p>
            </div>
          </div>
        </div>

        {/* Quick Reference */}
        <div className="p-4 rounded-xl bg-neutral-100 border border-neutral-200">
          <h2 className="text-base font-bold text-neutral-800 mb-3 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-500" />
            Quick Reference
          </h2>
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-xs font-bold">1</span>
              <span className="text-neutral-700">Use <code className="bg-neutral-200 px-1 rounded text-xs">rendererType: &apos;dom&apos;</code></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center text-xs font-bold">2</span>
              <span className="text-neutral-700">Add hidden input for keyboard</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-xs font-bold">3</span>
              <span className="text-neutral-700">Listen to <code className="bg-neutral-200 px-1 rounded text-xs">visualViewport.resize</code></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-xs font-bold">4</span>
              <span className="text-neutral-700">Use <code className="bg-neutral-200 px-1 rounded text-xs">100dvh</code> for height</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">5</span>
              <span className="text-neutral-700">Handle touch paste manually</span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <div className="pt-4 border-t border-neutral-200">
          <div className="grid grid-cols-2 gap-3">
            <Link 
              href="/docs/miadi-agent"
              className="p-4 rounded-xl bg-white border border-neutral-200 hover:border-blue-300 hover:bg-blue-50 transition-all active:scale-[0.98]"
            >
              <p className="text-xs text-neutral-500 mb-1">Previous</p>
              <p className="text-sm font-semibold text-neutral-800">Miadi Agent</p>
            </Link>
            <Link 
              href="/docs/miadi-agent/navigator"
              className="p-4 rounded-xl bg-white border border-neutral-200 hover:border-blue-300 hover:bg-blue-50 transition-all active:scale-[0.98]"
            >
              <p className="text-xs text-neutral-500 mb-1">Next</p>
              <p className="text-sm font-semibold text-neutral-800">Navigator</p>
            </Link>
          </div>
        </div>

      </main>

      {/* Footer */}
      <footer className="px-4 py-6 text-center border-t border-neutral-200 bg-white mt-8">
        <p className="text-xs text-neutral-500">
          xterm.js iOS Compatibility Guide
        </p>
        <p className="text-xs text-neutral-400 mt-1">
          Based on terminal agent runtime specs
        </p>
      </footer>
    </div>
  )
}
