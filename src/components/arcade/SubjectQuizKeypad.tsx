import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Delete,
  GraduationCap,
  ListChecks,
  Plus,
} from 'lucide-react';
import { KeypadTargetField, QuizOsView } from './SubjectGbaHeader';

interface SubjectQuizKeypadProps {
  quizView: QuizOsView;
  keypadTarget: KeypadTargetField;
  onDigit: (ch: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onToggleScoreTarget: () => void;
  onJumpView: (view: QuizOsView) => void;
  onStartNewQuiz: () => void;
  onBack: () => void;
  onNext: () => void;
  onSave: () => void;
}

const NUM_KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.'];

/** Physical slide-down mini keyboard / calculator extension docked under the console. */
export const SubjectQuizKeypad: React.FC<SubjectQuizKeypadProps> = ({
  quizView,
  keypadTarget,
  onDigit,
  onBackspace,
  onClear,
  onToggleScoreTarget,
  onJumpView,
  onStartNewQuiz,
  onBack,
  onNext,
  onSave,
}) => {
  const isScoreEntry =
    quizView === 'plan-score' || quizView === 'midterm' || quizView === 'final';

  return (
    <div
      className="relative z-0 -mt-5 mx-auto w-[96%] sm:w-[92%] overflow-hidden rounded-b-[22px] border-[3px] border-t-0 border-[#231F1C] bg-[#22262C] px-3 pt-8 pb-3.5 sm:px-5 sm:pt-9 shadow-[0_7px_0_0_#231F1C]"
      aria-label="Slide-down quiz keypad"
    >
      {/* Top recessed hinge groove */}
      <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#5CF29B]" />
          <span className="font-pixel text-[7px] text-[#A2ABB6]">
            KP-04 MODULE
          </span>
        </div>
        <span className="font-pixel text-[7px] text-[#FBC052]">
          {isScoreEntry
            ? `INPUT → ${keypadTarget.toUpperCase()}`
            : 'SELECT MODE'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[120px_minmax(0,1fr)_104px]">
        {/* Left column: 4 physical mode shortcut keys */}
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-1">
          <button
            type="button"
            onClick={onStartNewQuiz}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border-2 border-[#0E1013] font-pixel text-[7.5px] font-bold cursor-pointer ${
              quizView.startsWith('plan-')
                ? 'translate-y-[1px] bg-[#FBC052] text-[#1A1715]'
                : 'bg-[#323842] text-[#EAECEF] shadow-[0_3px_0_0_#0E1013] active:translate-y-[2px]'
            }`}
          >
            <Plus className="h-3 w-3" strokeWidth={2.6} />
            <span className="hidden xs:inline sm:inline">QUIZ</span>
          </button>
          <button
            type="button"
            onClick={() => onJumpView('log')}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border-2 border-[#0E1013] font-pixel text-[7.5px] font-bold cursor-pointer ${
              quizView === 'log'
                ? 'translate-y-[1px] bg-[#64F5A3] text-[#14171A]'
                : 'bg-[#323842] text-[#EAECEF] shadow-[0_3px_0_0_#0E1013] active:translate-y-[2px]'
            }`}
          >
            <ListChecks className="h-3 w-3" strokeWidth={2.3} />
            <span className="hidden xs:inline sm:inline">LOG</span>
          </button>
          <button
            type="button"
            onClick={() => onJumpView('midterm')}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border-2 border-[#0E1013] font-pixel text-[7.5px] font-bold cursor-pointer ${
              quizView === 'midterm'
                ? 'translate-y-[1px] bg-[#63D2FF] text-[#14171A]'
                : 'bg-[#323842] text-[#EAECEF] shadow-[0_3px_0_0_#0E1013] active:translate-y-[2px]'
            }`}
          >
            <GraduationCap className="h-3 w-3" strokeWidth={2.3} />
            <span className="hidden xs:inline sm:inline">MID</span>
          </button>
          <button
            type="button"
            onClick={() => onJumpView('final')}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border-2 border-[#0E1013] font-pixel text-[7.5px] font-bold cursor-pointer ${
              quizView === 'final'
                ? 'translate-y-[1px] bg-[#C0A6FF] text-[#14171A]'
                : 'bg-[#323842] text-[#EAECEF] shadow-[0_3px_0_0_#0E1013] active:translate-y-[2px]'
            }`}
          >
            <Award className="h-3 w-3" strokeWidth={2.3} />
            <span className="hidden xs:inline sm:inline">FINAL</span>
          </button>
        </div>

        {/* Center: Numeric calculator keycaps */}
        <div className="grid grid-cols-3 gap-1.5">
          {NUM_KEYS.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => onDigit(ch)}
              className="flex h-9 items-center justify-center rounded-lg border-2 border-[#0E1013] bg-[#F5EFE0] font-pixel text-xs font-bold text-[#231F1C] shadow-[0_3px_0_0_#0E1013] hover:bg-[#FFFCF0] active:translate-y-[2px] active:shadow-[0_1px_0_0_#0E1013] cursor-pointer"
            >
              {ch}
            </button>
          ))}
          <button
            type="button"
            onClick={onBackspace}
            aria-label="Backspace"
            title="Backspace"
            className="flex h-9 items-center justify-center rounded-lg border-2 border-[#0E1013] bg-[#E3D9C4] text-[#231F1C] shadow-[0_3px_0_0_#0E1013] hover:bg-[#EFE6D4] active:translate-y-[2px] active:shadow-[0_1px_0_0_#0E1013] cursor-pointer"
          >
            <Delete className="h-4 w-4" strokeWidth={2.3} />
          </button>
        </div>

        {/* Right column: Field switch, Clear, Back/Next, Save */}
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-1">
          <button
            type="button"
            onClick={onToggleScoreTarget}
            title="Switch between Score and Total"
            className="flex h-9 items-center justify-center rounded-lg border-2 border-[#0E1013] bg-[#3B424E] font-pixel text-[7.5px] font-bold text-[#FFFCF0] shadow-[0_3px_0_0_#0E1013] active:translate-y-[2px] cursor-pointer"
          >
            {keypadTarget === 'score'
              ? 'SC / tot'
              : keypadTarget === 'total'
                ? 'sc / TOT'
                : 'FIELD'}
          </button>
          <button
            type="button"
            onClick={onClear}
            className="flex h-9 items-center justify-center rounded-lg border-2 border-[#0E1013] bg-[#C85A34] font-pixel text-[7.5px] font-bold text-[#FFFCF0] shadow-[0_3px_0_0_#0E1013] active:translate-y-[2px] cursor-pointer"
          >
            CLR
          </button>
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={onBack}
              aria-label="Previous step"
              title="Back"
              className="flex h-9 items-center justify-center rounded-lg border-2 border-[#0E1013] bg-[#323842] text-[#FFFCF0] shadow-[0_3px_0_0_#0E1013] active:translate-y-[2px] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next step"
              title="Next"
              className="flex h-9 items-center justify-center rounded-lg border-2 border-[#0E1013] bg-[#323842] text-[#FFFCF0] shadow-[0_3px_0_0_#0E1013] active:translate-y-[2px] cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={onSave}
            className="flex h-9 items-center justify-center gap-1 rounded-lg border-2 border-[#0E1013] bg-[#2FA4A0] font-pixel text-[8px] font-bold text-[#FFFCF0] shadow-[0_3px_0_0_#0E1013] active:translate-y-[2px] cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
            <span className="hidden sm:inline">OK</span>
          </button>
        </div>
      </div>
    </div>
  );
};
