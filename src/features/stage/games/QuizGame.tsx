import { useState, useTransition } from 'react';
import { playStageCue } from '@/games/engine';

interface QuizGameProps {
  questions: Array<{ prompt: string; options: string[]; correct_index: number }>;
  timePerQuestionSec: number;
  accentColor: string;
  bgTextColor: string;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  onAnswer: (questionIndex: number, optionIndex: number) => void;
  onGameOver: (correctCount: number, totalQuestions: number, score: number) => void;
}

export default function QuizGame({
  questions,
  soundEnabled,
  hapticsEnabled,
  onAnswer,
  onGameOver,
}: QuizGameProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [, startTransition] = useTransition();

  const currentQ = questions[currentIndex];
  if (!currentQ) {
    return null;
  }

  const handleSelect = (optIdx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(optIdx);

    playStageCue('tap', { soundEnabled, hapticsEnabled });
    onAnswer(currentIndex, optIdx);

    const isCorrect = optIdx === currentQ.correct_index;
    const nextCorrect = isCorrect ? correctCount + 1 : correctCount;
    const nextScore = isCorrect ? score + 100 : score;
    if (isCorrect) {
      playStageCue('match', { soundEnabled, hapticsEnabled });
    } else {
      playStageCue('miss', { soundEnabled, hapticsEnabled });
    }

    setCorrectCount(nextCorrect);
    setScore(nextScore);

    setTimeout(() => {
      startTransition(() => {
        setSelectedOption(null);
        const nextIdx = currentIndex + 1;
        if (nextIdx >= questions.length) {
          playStageCue('finish', { soundEnabled, hapticsEnabled });
          onGameOver(nextCorrect, questions.length, nextScore);
        } else {
          setCurrentIndex(nextIdx);
        }
      });
    }, 600);
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-6 text-left select-none">
      <div className="flex items-center justify-between text-[length:var(--text-small)] font-semibold px-2">
        <span>
          Question {currentIndex + 1} of {questions.length}
        </span>
        <span>Score: {score}</span>
      </div>

      <div className="p-6 rounded-[var(--radius-card-lg)] bg-[var(--bg-dark-2)]/90 backdrop-blur space-y-6 border border-white/10">
        <h2 className="text-[18px] sm:text-[20px] font-semibold leading-snug tracking-tight text-[var(--text-inv)]">
          {currentQ.prompt}
        </h2>

        <div className="space-y-3">
          {currentQ.options.map((opt, optIdx) => {
            const isSelected = selectedOption === optIdx;
            const isCorrectOption = optIdx === currentQ.correct_index;
            let btnBg = 'rgba(255, 255, 255, 0.08)';
            let btnBorder = 'rgba(255, 255, 255, 0.15)';

            if (selectedOption !== null) {
              if (isCorrectOption) {
                btnBg = 'rgba(22, 116, 50, 0.8)';
                btnBorder = '#4ade80';
              } else if (isSelected) {
                btnBg = 'rgba(215, 0, 21, 0.8)';
                btnBorder = '#ff6b6b';
              }
            }

            return (
              <button
                key={opt}
                type="button"
                disabled={selectedOption !== null}
                onClick={() => handleSelect(optIdx)}
                style={{ backgroundColor: btnBg, borderColor: btnBorder }}
                className="w-full min-h-[52px] p-4 rounded-[var(--radius-control)] border text-[length:var(--text-small)] font-medium text-left text-[var(--text-inv)] transition-all hover:bg-white/15 active:scale-[0.99] cursor-pointer"
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
