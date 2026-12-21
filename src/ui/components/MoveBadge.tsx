import React from 'react';
import { MOVE_META, type MoveClassification } from '@/types/review';
import type { I18nStrings } from '@/core/i18n';

interface MoveBadgeProps {
  classification: MoveClassification;
  strings?: I18nStrings;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export const MoveBadge: React.FC<MoveBadgeProps> = ({
  classification,
  strings,
  size = 'sm',
  showLabel = true,
}) => {
  const meta = MOVE_META[classification];
  const label = strings?.moves[classification]?.label ?? classification;

  const sizeClasses = {
    xs: 'text-[10px] px-1.5 py-0.5 gap-1',
    sm: 'text-xs px-2 py-0.5 gap-1.5',
    md: 'text-xs px-2.5 py-1 gap-1.5',
    lg: 'text-sm px-3 py-1.5 gap-2',
  }[size];

  const circleClasses = {
    xs: 'w-4 h-4 text-[9px]',
    sm: 'w-5 h-5 text-[10px]',
    md: 'w-6 h-6 text-xs',
    lg: 'w-7 h-7 text-xs',
  }[size];

  if (!showLabel) {
    return (
      <span
        title={`${label} (${meta.symbol})`}
        className={`inline-flex items-center justify-center rounded-full font-extrabold text-white shrink-0 shadow-sm select-none ${circleClasses}`}
        style={{ backgroundColor: meta.color }}
      >
        {meta.symbol}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold shrink-0 select-none ${sizeClasses}`}
      style={{
        backgroundColor: meta.bgColor,
        color: meta.color,
        border: `1px solid ${meta.color}44`,
      }}
    >
      <span
        className={`inline-flex items-center justify-center rounded-full font-extrabold text-white ${circleClasses}`}
        style={{ backgroundColor: meta.color }}
      >
        {meta.symbol}
      </span>
      <span>{label}</span>
    </span>
  );
};
