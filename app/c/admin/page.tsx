"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"

type ConfigFile = 'personas' | 'capabilities' | 'modes'

interface ConfigData {
  personas?: any
  capabilities?: any  
  modes?: any
}

export default function AdminConfigEditor() {
  const [selectedFile, setSelectedFile] = useState<ConfigFile>('personas')
  const [configData, setConfigData] = useState<ConfigData>({})
  const [editContent, setEditContent] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)
  const [isValidJson, setIsValidJson] = useState(true)

  // Load configuration data
  useEffect(() => {
    loadConfigData()
  }, [])

  // Update edit content when file selection changes
  useEffect(() => {
    if (configData[selectedFile]) {
      setEditContent(JSON.stringify(configData[selectedFile], null, 2))
    }
  }, [selectedFile, configData])

  // Validate JSON as user types
  useEffect(() => {
    if (!editContent.trim()) {
      setIsValidJson(true)
      return
    }
    
    try {
      JSON.parse(editContent)
      setIsValidJson(true)
    } catch {
      setIsValidJson(false)
    }
  }, [editContent])

  const loadConfigData = async () => {
    setIsLoading(true)
    try {
      const responses = await Promise.all([
        fetch('/api/admin/config/personas'),
        fetch('/api/admin/config/capabilities'),
        fetch('/api/admin/config/modes')
      ])

      const [personasRes, capabilitiesRes, modesRes] = responses
      
      if (personasRes.ok && capabilitiesRes.ok && modesRes.ok) {
        const [personas, capabilities, modes] = await Promise.all([
          personasRes.json(),
          capabilitiesRes.json(),
          modesRes.json()
        ])
        
        setConfigData({ personas, capabilities, modes })
        setEditContent(JSON.stringify(personas, null, 2))
      } else {
        setMessage({ type: 'error', text: 'Failed to load configuration files' })
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Error loading configuration data' })
    } finally {
      setIsLoading(false)
    }
  }

  const saveConfig = async () => {
    if (!isValidJson) {
      setMessage({ type: 'error', text: 'Please fix JSON syntax errors before saving' })
      return
    }

    setIsLoading(true)
    setMessage(null)

    try {
      const parsedContent = JSON.parse(editContent)
      
      const response = await fetch(`/api/admin/config/${selectedFile}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsedContent)
      })

      if (response.ok) {
        setMessage({ type: 'success', text: `${selectedFile}.json saved successfully` })
        // Reload to ensure we have the latest data
        await loadConfigData()
      } else {
        const error = await response.json()
        setMessage({ type: 'error', text: error.message || 'Failed to save configuration' })
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Error parsing or saving JSON data' })
    } finally {
      setIsLoading(false)
    }
  }

  const resetToOriginal = () => {
    if (configData[selectedFile]) {
      setEditContent(JSON.stringify(configData[selectedFile], null, 2))
      setMessage(null)
    }
  }

  const getFileStats = (file: ConfigFile) => {
    const data = configData[file]
    if (!data) return null

    switch (file) {
      case 'personas':
        return {
          count: data.personas?.length || 0,
          label: 'personas'
        }
      case 'capabilities':
        return {
          count: data.capabilities?.length || 0,
          label: 'capabilities'
        }
      case 'modes':
        return {
          count: data.modes?.length || 0,
          label: 'modes'
        }
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Agent System Configuration Editor</h1>
        <p className="text-muted-foreground mt-2">
          Edit personas, capabilities, and modes configuration files
        </p>
	<p>PLEASE NOT THAT THIS WILL BE DEPRECATED AND WILL USE A TOTALLY NEW WAYS OF WORKING WITH AGENTS and the concepts of Personas (example <a href="https://github.com/acnlabs/openpersona" target="_blank">OpenPersona</a> — Open four-layer AI persona framework. Create, compose, and orchestrate AI personas with Soul / Body / Faculty / Skill architecture. </p>
																	
										<p>Other framework like <a href="https://github.com/omnidotdev/persona-json" target="_blank">Persona JSON</a> — 🎭 Portable non-human identity specification (persona.json schema) with : <a href="https://github.com/omnidotdev/persona-json#structure" target="_blank">Structure</a> persona.schema.json : identity.schema.json     # Core identity (required)<br />
										voice.schema.json        # Voice/audio settings<br />
										personality.schema.json  # Behavior and communication<br />
										branding.schema.json     # Visual identity<br />
										capabilities.schema.json # Permissions and tools<br />
										</p>
      </div>

      <Alert className="mb-6">
        <AlertDescription>
          This page may be deprecated or change a lot. The personas, capabilities and modes it edits may be reused as ideas in what the factory already has.
        </AlertDescription>
      </Alert>

      {/* File Selector */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Select Configuration File</CardTitle>
          <CardDescription>
            Choose which configuration file to edit
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            <Select value={selectedFile} onValueChange={(value: ConfigFile) => setSelectedFile(value)}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="personas">personas.json</SelectItem>
                <SelectItem value="capabilities">capabilities.json</SelectItem>
                <SelectItem value="modes">modes.json</SelectItem>
              </SelectContent>
            </Select>
            
            {/* File stats */}
            {getFileStats(selectedFile) && (
              <Badge variant="secondary">
                {getFileStats(selectedFile)?.count} {getFileStats(selectedFile)?.label}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Editor */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>JSON Editor - {selectedFile}.json</span>
            <div className="flex gap-2">
              {!isValidJson && (
                <Badge variant="destructive">Invalid JSON</Badge>
              )}
              {isValidJson && (
                <Badge variant="outline">Valid JSON</Badge>
              )}
            </div>
          </CardTitle>
          <CardDescription>
            Edit the JSON configuration. Changes are validated in real-time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            className={`min-h-96 font-mono text-sm ${!isValidJson ? 'border-red-500' : ''}`}
            placeholder="Loading configuration..."
          />
        </CardContent>
      </Card>

      {/* Actions */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <Button 
              onClick={saveConfig} 
              disabled={isLoading || !isValidJson}
              className="flex-1 sm:flex-initial"
            >
              {isLoading ? 'Saving...' : 'Save Configuration'}
            </Button>
            <Button 
              variant="outline" 
              onClick={resetToOriginal}
              disabled={isLoading}
            >
              Reset to Original
            </Button>
            <Button 
              variant="outline" 
              onClick={loadConfigData}
              disabled={isLoading}
            >
              Reload
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Messages */}
      {message && (
        <Alert className={message.type === 'error' ? 'border-red-500' : 'border-green-500'}>
          <AlertDescription>
            {message.text}
          </AlertDescription>
        </Alert>
      )}

      {/* Help */}
      <Card>
        <CardHeader>
          <CardTitle>Configuration Help</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p><strong>personas.json:</strong> Defines agent personalities with capabilities, traits, and default modes</p>
          <p><strong>capabilities.json:</strong> Lists all available agent capabilities with descriptions and permissions</p>
          <p><strong>modes.json:</strong> Defines interaction modes with context variables and UI adapters</p>
          <p className="text-orange-600 font-medium">⚠️ Changes take effect immediately. Test thoroughly before saving in production.</p>
        </CardContent>
      </Card>
    </div>
  )
}
