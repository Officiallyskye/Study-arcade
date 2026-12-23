import React from 'react';
import { DeckIconName } from '@/src/lib/arcade';
import { SubjectItemIcon } from './SubjectItemIcon';

export const DECK_ICON_OPTIONS: Array<{ id: DeckIconName; label: string }> = [
  { id: 'stethoscope', label: 'Nursing' },
  { id: 'flask-conical', label: 'Chem' },
  { id: 'box', label: 'Math' },
  { id: 'brain', label: 'Psych' },
  { id: 'atom', label: 'Physics' },
  { id: 'dna', label: 'Genetics' },
  { id: 'calculator', label: 'Calc' },
  { id: 'heart-pulse', label: 'Physio' },
  { id: 'microscope', label: 'Micro' },
  { id: 'book-open', label: 'Study' },
];

export const DeckIcon: React.FC<{
  name: DeckIconName | string;
  className?: string;
  strokeWidth?: number;
}> = ({ name, className = 'h-7 w-7', strokeWidth = 2.1 }) => (
  <SubjectItemIcon
    name={name}
    className={className}
    imageClassName={`${className} rounded-md object-contain`}
    strokeWidth={strokeWidth}
  />
);
