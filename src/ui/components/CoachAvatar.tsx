import React from 'react';

interface CoachAvatarProps {
  accentColor?: string;
  size?: number;
}

export const CoachAvatar: React.FC<CoachAvatarProps> = ({
  accentColor = '#81b64c',
  size = 40,
}) => {
  return (
    <div
      className="rounded-xl flex items-center justify-center shrink-0 shadow-md relative overflow-hidden"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, #3c3834 0%, #262421 100%)`,
        border: `1.5px solid ${accentColor}88`,
      }}
    >
      <svg
        width={Math.round(size * 0.68)}
        height={Math.round(size * 0.68)}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Sleek Chess Knight silhouette */}
        <path
          d="M19 21H5V19C5 17.9 5.9 17 7 17H17C18.1 17 19 17.9 19 19V21Z"
          fill={accentColor}
        />
        <path
          d="M16.8 15.5H7.6C7.9 13 9.2 11.4 10.6 10.2C9.5 10.2 8.2 10.4 7.1 10.9C6.4 11.2 5.6 10.7 5.6 9.9V9.1C5.6 8.3 6 7.5 6.7 7L9.6 4.8L9.2 3.2C9.1 2.7 9.6 2.3 10.1 2.5L12.6 3.5C15.5 4.2 17.5 6.8 17.5 10C17.5 12.1 17.2 13.9 16.8 15.5Z"
          fill="#f1f0ee"
        />
        <circle cx="10.2" cy="7.2" r="1" fill="#262421" />
      </svg>
    </div>
  );
};
