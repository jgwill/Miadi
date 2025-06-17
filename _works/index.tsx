
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AgentProvider } from './contexts/AgentContext';
import { MessageProvider } from './contexts/MessageContext';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <MessageProvider>
      <AgentProvider>
        <App />
      </AgentProvider>
    </MessageProvider>
  </React.StrictMode>
);