import React from 'react';
import {
  Atom,
  BookOpen,
  Box,
  Brain,
  Calculator,
  Dna,
  FlaskConical,
  HeartPulse,
  Microscope,
  Stethoscope,
} from 'lucide-react';
import { DeckIconName } from '@/src/lib/arcade';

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
  name: DeckIconName;
  className?: string;
  strokeWidth?: number;
}> = ({ name, className = 'h-7 w-7', strokeWidth = 2.1 }) => {
  switch (name) {
    case 'stethoscope':
      return <Stethoscope className={className} strokeWidth={strokeWidth} />;
    case 'flask-conical':
      return <FlaskConical className={className} strokeWidth={strokeWidth} />;
    case 'box':
      return <Box className={className} strokeWidth={strokeWidth} />;
    case 'brain':
      return <Brain className={className} strokeWidth={strokeWidth} />;
    case 'atom':
      return <Atom className={className} strokeWidth={strokeWidth} />;
    case 'dna':
      return <Dna className={className} strokeWidth={strokeWidth} />;
    case 'calculator':
      return <Calculator className={className} strokeWidth={strokeWidth} />;
    case 'heart-pulse':
      return <HeartPulse className={className} strokeWidth={strokeWidth} />;
    case 'microscope':
      return <Microscope className={className} strokeWidth={strokeWidth} />;
    case 'book-open':
      return <BookOpen className={className} strokeWidth={strokeWidth} />;
  }
};
