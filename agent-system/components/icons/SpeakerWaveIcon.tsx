import React from 'react';

const SpeakerWaveIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 7.5l.415-.207a.75.75 0 011.085.67V10.5m0 0h6m-6 0a.75.75 0 001.085.67l.415-.207M8.25 10.5V7.5m0 3V12m0-1.5H12m3.75 1.5H12m0 0V7.5m0 3v1.5m0 0H8.25m3.75 0h3.75M3 10.5a8.25 8.25 0 1115.658 5.662l-3.206-.641a3 3 0 00-2.094.026L10.5 16.5M3 10.5C3 8.843 4.343 7.5 6 7.5h1.532c.623 0 1.211.235 1.657.635l.478.441m5.972-.478a.75.75 0 00-1.085.67V10.5m0 0h-6m6 0a.75.75 0 01-1.085.67l-.415-.207m1.5 1.5H12m0 0V7.5m0 3v1.5m0 0h-3.75M12 12h3.75m0 0V7.5M12 12v1.5m0 0h3.75M3.75 16.5c-.563-.041-1.106-.126-1.627-.253a.75.75 0 01-.522-1.018l.843-1.872a.75.75 0 011.018-.522c.491.222.997.404 1.513.547M21 10.5a8.25 8.25 0 00-15.658 5.662l3.206-.641a3 3 0 012.094.026L10.5 16.5M21 10.5c0-1.657-1.343-3-3-3h-1.532a2.25 2.25 0 00-1.657.635l-.478.441" />
  </svg>
);

export default SpeakerWaveIcon;