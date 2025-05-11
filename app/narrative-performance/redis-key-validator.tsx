"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { CheckCircle2, XCircle, Search, Loader2 } from "lucide-react"

export default function RedisKeyValidator() {
  const [key, setKey] = useState("")
  const [isValidating, setIsValidating] = useState(false)
  const [validationResult, setValidationResult] = useState<{
    valid: boolean
    exists: boolean
    hasAvenStructure: boolean
    message: string
  } | null>(null)

  const validateKey = async () => {
    if (!key.trim()) return

    setIsValidating(true)
    setValidationResult(null)

    try {
      // This would be a real API call in production
      // Simulating API call for demonstration
      await new Promise((resolve) => setTimeout(resolve, 1500))

      // For demo purposes, we'll simulate a successful validation
      // In a real implementation, this would check Redis
      const exists = true
      const hasAvenStructure = key.includes("aven:") || key.includes("narrative:")

      setValidationResult({
        valid: exists && hasAvenStructure,
        exists,
        hasAvenStructure,
        message: exists
          ? hasAvenStructure
            ? "Key exists and contains valid AVEN structure! Ready for performance."
            : "Key exists but doesn't follow AVEN template structure."
          : "Key not found in Redis database.",
      })
    } catch (error) {
      setValidationResult({
        valid: false,
        exists: false,
        hasAvenStructure: false,
        message: "Error validating key. Please try again.",
      })
    } finally {
      setIsValidating(false)
    }
  }

  return (
    <Card className="w-full max-w-md mx-auto border-2 border-gray-300 shadow-lg">
      <CardHeader className="bg-gradient-to-r from-purple-100 to-blue-100 rounded-t-lg">
        <CardTitle className="text-xl text-gray-900">Redis Key Validator</CardTitle>
        <CardDescription className="text-gray-700 font-medium">
          Enter a Redis key to validate for Narrative Performance
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="redis-key" className="text-sm font-medium text-gray-700">
              Redis Key
            </label>
            <div className="flex space-x-2">
              <Input
                id="redis-key"
                placeholder="Enter Redis key (e.g., narrative:my-story)"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                className="border-2 border-gray-300"
              />
              <Button
                onClick={validateKey}
                disabled={isValidating || !key.trim()}
                className="bg-purple-600 hover:bg-purple-700"
              >
                {isValidating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          {validationResult && (
            <Alert
              className={`border-2 ${validationResult.valid ? "border-green-300 bg-green-50" : "border-red-300 bg-red-50"}`}
            >
              <div className="flex items-start gap-3">
                {validationResult.valid ? (
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-600" />
                )}
                <div>
                  <AlertTitle className={validationResult.valid ? "text-green-800" : "text-red-800"}>
                    {validationResult.valid ? "Valid Key" : "Invalid Key"}
                  </AlertTitle>
                  <AlertDescription className="text-gray-800 font-medium">{validationResult.message}</AlertDescription>
                </div>
              </div>
            </Alert>
          )}

          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
            <h4 className="text-sm font-semibold text-blue-800 mb-2">Key Format Requirements:</h4>
            <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
              <li>Must exist in the Redis database</li>
              <li>Should follow AVEN template structure</li>
              <li>
                Recommended prefix: <code className="bg-blue-100 px-1 rounded">narrative:</code> or{" "}
                <code className="bg-blue-100 px-1 rounded">aven:</code>
              </li>
            </ul>
          </div>
        </div>
      </CardContent>
      <CardFooter className="bg-gray-50 border-t border-gray-200 rounded-b-lg">
        <p className="text-xs text-gray-500 w-full text-center">
          Valid keys can be used to create new performance sessions
        </p>
      </CardFooter>
    </Card>
  )
}
