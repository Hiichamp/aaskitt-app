import React from 'react';
import Svg, { Path } from 'react-native-svg';

interface VoteIconProps {
  size?: number;
  active?: boolean;
  color?: string;
}

/**
 * Reddit-style Upvote Arrow Icon (▲ / ⬆)
 * Outline when unvoted, Solid Filled Black when active.
 */
export function UpvoteIcon({ size = 16, active = false, color }: VoteIconProps) {
  const iconColor = color || (active ? '#0f172a' : '#64748b');

  if (active) {
    // FILLED Black Reddit Up Arrow (Voted)
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d="M 12 3.5 L 20 11.5 L 15 11.5 L 15 20.5 L 9 20.5 L 9 11.5 L 4 11.5 Z"
          fill={iconColor}
        />
      </Svg>
    );
  }

  // OUTLINE Reddit Up Arrow (Unvoted)
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M 12 3.5 L 20 11.5 L 15 11.5 L 15 20.5 L 9 20.5 L 9 11.5 L 4 11.5 Z"
        stroke={iconColor}
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

/**
 * Reddit-style Downvote Arrow Icon (▼ / ⬇)
 * Outline when unvoted, Solid Filled Black when active.
 */
export function DownvoteIcon({ size = 16, active = false, color }: VoteIconProps) {
  const iconColor = color || (active ? '#0f172a' : '#64748b');

  if (active) {
    // FILLED Black Reddit Down Arrow (Voted)
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d="M 12 20.5 L 4 12.5 L 9 12.5 L 9 3.5 L 15 3.5 L 15 12.5 L 20 12.5 Z"
          fill={iconColor}
        />
      </Svg>
    );
  }

  // OUTLINE Reddit Down Arrow (Unvoted)
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M 12 20.5 L 4 12.5 L 9 12.5 L 9 3.5 L 15 3.5 L 15 12.5 L 20 12.5 Z"
        stroke={iconColor}
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}
