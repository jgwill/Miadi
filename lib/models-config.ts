import fs from "fs"
import path from "path"

// Define the model configuration interface
export interface ModelConfig {
  id: string
  name: string
  provider: string
  providerId: string
  enabled: boolean
  toolCallType: string
}

// Define the models configuration interface
export interface ModelsConfig {
  models: ModelConfig[]
}

// Path to the models configuration file
const CONFIG_PATH = path.join(process.cwd(), "lib/config/models.json")

// Get all models from the configuration file
export function getModels(): ModelConfig[] {
  try {
    const configData = fs.readFileSync(CONFIG_PATH, "utf8")
    const config: ModelsConfig = JSON.parse(configData)
    return config.models.filter((model) => model.enabled) || []
  } catch (error) {
    console.error("Error reading models configuration:", error)
    return []
  }
}

// Get a specific model by ID
export function getModelById(id: string): ModelConfig | undefined {
  const models = getModels()
  return models.find((model) => model.id === id)
}

// Get the first enabled model (default)
export function getDefaultModel(): ModelConfig | undefined {
  const models = getModels()
  return models[0]
}
