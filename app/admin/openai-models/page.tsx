"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import type { OpenAIModelConfig } from "@/types/openai-config"

export default function OpenAIModelsPage() {
  const [models, setModels] = useState<OpenAIModelConfig[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState("")
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [formData, setFormData] = useState<OpenAIModelConfig>({
    id: "",
    name: "",
    apiKey: "",
    baseUrl: "",
    organization: "",
    maxTokens: 1024,
    temperature: 0.7,
    isDefault: false,
  })
  const [isEditing, setIsEditing] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const router = useRouter()

  // Fetch models
  const fetchModels = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const response = await fetch("/api/openai/config", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        if (response.status === 401) {
          setIsAuthenticated(false)
          throw new Error("Unauthorized. Please provide a valid token.")
        }
        throw new Error(`Error: ${response.status}`)
      }

      const data = await response.json()
      setModels(data.models || [])
      setIsAuthenticated(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  // Handle authentication
  const handleAuthenticate = () => {
    if (!token.trim()) {
      setError("Please enter a token")
      return
    }

    fetchModels()
  }

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target as HTMLInputElement

    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked
      setFormData((prev) => ({ ...prev, [name]: checked }))
    } else if (type === "number") {
      setFormData((prev) => ({ ...prev, [name]: value === "" ? undefined : Number(value) }))
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }))
    }
  }

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      setIsLoading(true)
      setError(null)

      const response = await fetch("/api/openai/config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        throw new Error(`Error: ${response.status}`)
      }

      // Reset form and refresh models
      setFormData({
        id: "",
        name: "",
        apiKey: "",
        baseUrl: "",
        organization: "",
        maxTokens: 1024,
        temperature: 0.7,
        isDefault: false,
      })
      setIsEditing(false)
      setEditingId(null)
      fetchModels()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  // Handle model deletion
  const handleDelete = async (id: string) => {
    if (!confirm(`Are you sure you want to delete the model configuration for "${id}"?`)) {
      return
    }

    try {
      setIsLoading(true)
      setError(null)

      const response = await fetch(`/api/openai/config?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error(`Error: ${response.status}`)
      }

      // Refresh models
      fetchModels()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  // Handle model editing
  const handleEdit = (model: OpenAIModelConfig) => {
    // We need to prompt for the API key since it's masked in the response
    const apiKey = prompt("Please enter the API key for this model (or a new one):")
    if (apiKey === null) return // User cancelled

    setFormData({
      ...model,
      apiKey: apiKey || model.apiKey,
    })
    setIsEditing(true)
    setEditingId(model.id)
  }

  // Cancel editing
  const handleCancelEdit = () => {
    setFormData({
      id: "",
      name: "",
      apiKey: "",
      baseUrl: "",
      organization: "",
      maxTokens: 1024,
      temperature: 0.7,
      isDefault: false,
    })
    setIsEditing(false)
    setEditingId(null)
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-4">
      <div className="w-full max-w-4xl bg-white p-6 rounded-lg shadow-md">
        <h1 className="text-2xl font-bold mb-6 text-center">OpenAI Model Configurations</h1>

        {!isAuthenticated ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="token" className="block text-sm font-medium">
                Writer Token
              </label>
              <input
                id="token"
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter your writer token"
              />
            </div>
            <button
              onClick={handleAuthenticate}
              disabled={isLoading}
              className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
            >
              {isLoading ? "Authenticating..." : "Authenticate"}
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Model Form */}
            <div className="bg-gray-50 p-4 rounded-md">
              <h2 className="text-xl font-semibold mb-4">
                {isEditing ? "Edit Model Configuration" : "Add New Model Configuration"}
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="id" className="block text-sm font-medium text-gray-700 mb-1">
                      Model ID*
                    </label>
                    <input
                      type="text"
                      id="id"
                      name="id"
                      value={formData.id}
                      onChange={handleInputChange}
                      disabled={isEditing}
                      required
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                      placeholder="e.g., gpt-3.5-turbo-ft-123456"
                    />
                  </div>
                  <div>
                    <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                      Display Name*
                    </label>
                    <input
                      type="text"
                      id="name"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      required
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="e.g., My Custom GPT Model"
                    />
                  </div>
                  <div>
                    <label htmlFor="apiKey" className="block text-sm font-medium text-gray-700 mb-1">
                      API Key*
                    </label>
                    <input
                      type="password"
                      id="apiKey"
                      name="apiKey"
                      value={formData.apiKey}
                      onChange={handleInputChange}
                      required
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="sk-..."
                    />
                  </div>
                  <div>
                    <label htmlFor="baseUrl" className="block text-sm font-medium text-gray-700 mb-1">
                      Base URL (Optional)
                    </label>
                    <input
                      type="text"
                      id="baseUrl"
                      name="baseUrl"
                      value={formData.baseUrl || ""}
                      onChange={handleInputChange}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="https://api.openai.com"
                    />
                  </div>
                  <div>
                    <label htmlFor="organization" className="block text-sm font-medium text-gray-700 mb-1">
                      Organization ID (Optional)
                    </label>
                    <input
                      type="text"
                      id="organization"
                      name="organization"
                      value={formData.organization || ""}
                      onChange={handleInputChange}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="org-..."
                    />
                  </div>
                  <div>
                    <label htmlFor="maxTokens" className="block text-sm font-medium text-gray-700 mb-1">
                      Max Tokens (Default)
                    </label>
                    <input
                      type="number"
                      id="maxTokens"
                      name="maxTokens"
                      value={formData.maxTokens || ""}
                      onChange={handleInputChange}
                      min="1"
                      max="8192"
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="1024"
                    />
                  </div>
                  <div>
                    <label htmlFor="temperature" className="block text-sm font-medium text-gray-700 mb-1">
                      Temperature (Default)
                    </label>
                    <input
                      type="number"
                      id="temperature"
                      name="temperature"
                      value={formData.temperature || ""}
                      onChange={handleInputChange}
                      min="0"
                      max="2"
                      step="0.1"
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="0.7"
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="isDefault"
                    name="isDefault"
                    checked={formData.isDefault || false}
                    onChange={handleInputChange}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <label htmlFor="isDefault" className="ml-2 block text-sm text-gray-700">
                    Set as default model
                  </label>
                </div>
                <div className="flex justify-end space-x-3">
                  {isEditing && (
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
                  >
                    {isLoading ? "Saving..." : isEditing ? "Update Model" : "Add Model"}
                  </button>
                </div>
              </form>
            </div>

            {/* Models List */}
            <div>
              <h2 className="text-xl font-semibold mb-4">Configured Models</h2>
              {isLoading ? (
                <p className="text-center text-gray-500">Loading models...</p>
              ) : models.length === 0 ? (
                <p className="text-center text-gray-500">No models configured yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th
                          scope="col"
                          className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                        >
                          Model ID
                        </th>
                        <th
                          scope="col"
                          className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                        >
                          Name
                        </th>
                        <th
                          scope="col"
                          className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                        >
                          API Key
                        </th>
                        <th
                          scope="col"
                          className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                        >
                          Default
                        </th>
                        <th
                          scope="col"
                          className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider"
                        >
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {models.map((model) => (
                        <tr key={model.id}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{model.id}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{model.name}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{model.apiKey}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {model.isDefault ? "✓" : ""}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <button
                              onClick={() => handleEdit(model)}
                              className="text-blue-600 hover:text-blue-900 mr-4"
                            >
                              Edit
                            </button>
                            <button onClick={() => handleDelete(model.id)} className="text-red-600 hover:text-red-900">
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {error && <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-md">{error}</div>}
      </div>
    </main>
  )
}
