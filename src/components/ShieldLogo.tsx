import React from 'react';

export interface ShieldLogoProps {
  className?: string;
}

/**
 * Original inline SVG shield mark with a simple lotus/leaf inside.
 * Shown only beside the Pratikar name at the top of the real app's Home screen.
 */
export const ShieldLogo: React.FC<ShieldLogoProps> = ({ className = 'h-9 w-9 shrink-0' }) => (
  <svg
    className={className}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M16 3L5.5 7.2V15.4C5.5 22.1 10 27.2 16 29C22 27.2 26.5 22.1 26.5 15.4V7.2L16 3Z"
      fill="#DCE7FE"
      stroke="#0F1F4D"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Simple geometric lotus / leaf */}
    <path
      d="M16 9.5C13.8 12.2 13.8 16.5 16 19.5C18.2 16.5 18.2 12.2 16 9.5Z"
      fill="#2F5BEA"
      stroke="#0F1F4D"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16 19.5C13.1 18.7 11.2 16.4 11.1 13.4C13.3 14.1 14.9 16.1 16 19.5Z"
      fill="#FFFFFF"
      stroke="#0F1F4D"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16 19.5C18.9 18.7 20.8 16.4 20.9 13.4C18.7 14.1 17.1 16.1 16 19.5Z"
      fill="#FFFFFF"
      stroke="#0F1F4D"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12.5 21.2C14.8 21.8 17.2 21.8 19.5 21.2"
      stroke="#0F1F4D"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);
