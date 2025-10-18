# Spec: Gemini Service

**ID**: `spec.geminiService.md`  
**Version**: 1.0  
**Status**: Live  
**Source**: Reverse-engineered from `/src/Story_Architect_AI/services/geminiService.ts` using the RISE framework.

---

## 1. Core Creative Intent

The `geminiService` empowers the application to **generate structured, domain-specific content for story creation**. It serves as a specialized, abstracted bridge to the Google Gemini AI model. Its primary purpose is to translate high-level creative requests from various UI components (e.g., `CharacterPanel`, `WorldPanel`) into specific, well-formed prompts for the AI, and to ensure the AI's responses are returned as reliable, structured data that the application can immediately use.

## 2. Structural Dynamics

This service is architected to resolve the fundamental structural tension between the application's need for predictable, structured data and the often unstructured, free-form nature of Large Language Model responses.

-   **Current Reality**: A UI component has a high-level creative need (e.g., "create a character from this concept").
-   **Desired Outcome**: The UI component receives a perfectly structured, validated data object (e.g., a `CharacterProfile` object) that it can immediately render.
-   **Advancing Pattern**: By encapsulating the prompt engineering and schema enforcement logic, the service creates a reliable, advancing pattern where creative requests are consistently transformed into usable application data. This eliminates the need for brittle, error-prone parsing logic in the UI layer.

## 3. Creative Advancement Scenario: Generating a Structured Character Profile

This scenario describes the service's primary workflow.

-   **Desired Outcome**: The `CharacterPanel` component needs a new, structured character profile object to add to its state and display to the user.
-   **Current Reality**: The `CharacterPanel` only has a single string of text representing the user's high-level character concept.
-   **Natural Progression**:
    1.  The `CharacterPanel` invokes the `getCharacterProfile` function, passing the user's concept string.
    2.  The `geminiService` constructs a detailed, purpose-built prompt, instructing the Gemini model on its task.
    3.  Crucially, the service configures the API call to require a JSON response that conforms to a predefined `CHARACTER_PROFILE_SCHEMA`. This is the key structural constraint.
    4.  The service sends the request and receives a JSON string from the Gemini API.
    5.  It parses the string, adds a client-side unique ID, and returns a fully-formed `CharacterProfile` object.
-   **Resolution**: The `CharacterPanel` receives the exact data structure it needs. The tension between needing a structured object and having only a simple string is resolved by the service, which abstracts away all the complexity of the AI interaction.

## 4. Supporting Structures & Beloved Qualities

To enable this creative flow, the following architectural patterns are essential and must be preserved:

-   **Service Abstraction**: Encapsulating all AI API interactions within this single service is the most critical structural decision. It decouples the rest of the application from the specific implementation details of the AI provider, making the system modular and maintainable.
-   **Schema-Enforced JSON Response**: The use of the `responseMimeType: "application/json"` and `responseSchema` parameters in the API call is the most valuable and beloved quality of this service. It guarantees reliable, predictable, and structured data from the AI, which is a foundational requirement for building robust AI-powered applications.
-   **Specialized, Asynchronous Functions**: The pattern of creating a separate, `async` function for each distinct creative task (e.g., `getCharacterProfile`, `getEditorFeedback`) allows for tailored prompts, specific schemas, and clear separation of concerns within the service itself.
-   **Centralized Error Handling**: The `handleError` function provides a consistent and maintainable approach to managing potential failures in the AI interaction layer.
