"use client";

import React from 'react';
import { useMessages } from '../contexts/MessageContext';

const NotificationArea: React.FC = () => {
  const { notifications } = useMessages();

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2">
      {notifications.map((note, index) => (
        <div
          key={index}
          className="bg-secondary-600 text-white p-3 rounded-lg shadow-lg animate-fadeIn"
          role="alert"
        >
          {note}
        </div>
      ))}
    </div>
  );
};

export default NotificationArea;
    