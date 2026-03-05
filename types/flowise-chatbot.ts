/**
 * Flowise Chatbot Embedding Types
 * @module types/flowise-chatbot
 * @see https://github.com/jgwill/Miadi/issues/152
 */

export interface FlowiseButtonConfig {
  backgroundColor?: string;
  right?: number;
  bottom?: number;
  size?: number;
  dragAndDrop?: boolean;
  iconColor?: string;
  customIconSrc?: string;
  autoWindowOpen?: {
    autoOpen?: boolean;
    openDelay?: number;
    autoOpenOnMobile?: boolean;
  };
}

export interface FlowiseTooltipConfig {
  showTooltip?: boolean;
  tooltipMessage?: string;
  tooltipBackgroundColor?: string;
  tooltipTextColor?: string;
  tooltipFontSize?: number;
}

export interface FlowiseDisclaimerConfig {
  title?: string;
  message?: string;
  textColor?: string;
  buttonColor?: string;
  buttonText?: string;
  buttonTextColor?: string;
  blurredBackgroundColor?: string;
  backgroundColor?: string;
}

export interface FlowiseBotMessageConfig {
  backgroundColor?: string;
  textColor?: string;
  showAvatar?: boolean;
  avatarSrc?: string;
}

export interface FlowiseUserMessageConfig {
  backgroundColor?: string;
  textColor?: string;
  showAvatar?: boolean;
  avatarSrc?: string;
}

export interface FlowiseTextInputConfig {
  placeholder?: string;
  backgroundColor?: string;
  textColor?: string;
  sendButtonColor?: string;
  maxChars?: number;
  maxCharsWarningMessage?: string;
  autoFocus?: boolean;
  sendMessageSound?: boolean;
  sendSoundLocation?: string;
  receiveMessageSound?: boolean;
  receiveSoundLocation?: string;
}

export interface FlowiseChatWindowConfig {
  showTitle?: boolean;
  showAgentMessages?: boolean;
  title?: string;
  titleAvatarSrc?: string;
  welcomeMessage?: string;
  errorMessage?: string;
  backgroundColor?: string;
  backgroundImage?: string;
  height?: number | string;
  width?: number | string;
  fontSize?: number;
  starterPrompts?: string[];
  starterPromptFontSize?: number;
  clearChatOnReload?: boolean;
  sourceDocsTitle?: string;
  renderHTML?: boolean;
  botMessage?: FlowiseBotMessageConfig;
  userMessage?: FlowiseUserMessageConfig;
  textInput?: FlowiseTextInputConfig;
  feedback?: { color?: string };
  dateTimeToggle?: { date?: boolean; time?: boolean };
  footer?: {
    textColor?: string;
    text?: string;
    company?: string;
    companyLink?: string;
  };
}

export interface FlowiseTheme {
  button?: FlowiseButtonConfig;
  tooltip?: FlowiseTooltipConfig;
  disclaimer?: FlowiseDisclaimerConfig;
  customCSS?: string;
  chatWindow?: FlowiseChatWindowConfig;
}

export type ChatbotType = 'chatflow' | 'agentflow';

/**
 * Registered chatbot configuration stored in Redis
 */
export interface ChatbotConfig {
  chatflowid: string;
  namespace: string;
  apiHost: string;
  type: ChatbotType;
  theme?: FlowiseTheme;
  chatflowConfig?: Record<string, unknown>;
  observersConfig?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/**
 * Request body for chatbot registration
 */
export interface ChatbotRegistrationRequest {
  chatflowid: string;
  namespace: string;
  apiHost?: string;
  type?: ChatbotType;
  theme?: FlowiseTheme;
  chatflowConfig?: Record<string, unknown>;
  observersConfig?: Record<string, unknown>;
}

/**
 * Response from chatbot registration
 */
export interface ChatbotRegistrationResponse {
  success: boolean;
  chatbot?: ChatbotConfig;
  error?: string;
}

/**
 * Response from chatbot list
 */
export interface ChatbotListResponse {
  success: boolean;
  chatbots: ChatbotConfig[];
  error?: string;
}
