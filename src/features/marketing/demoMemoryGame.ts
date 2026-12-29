export type DemoSymbol = 'diamond' | 'circle' | 'star';

export interface DemoCard {
  id: string;
  position: number;
  symbol: DemoSymbol;
  label: string;
  matched: boolean;
}

export interface DemoGameState {
  cards: DemoCard[];
  flippedIds: string[];
  moves: number;
  statusMessage: string;
}

const SYMBOL_LABELS: Record<DemoSymbol, string> = {
  diamond: 'Diamond',
  circle: 'Circle',
  star: 'Star',
};

const INITIAL_LAYOUT: Array<{ id: string; symbol: DemoSymbol }> = [
  { id: 'd1', symbol: 'diamond' },
  { id: 'd2', symbol: 'circle' },
  { id: 'd3', symbol: 'star' },
  { id: 'd4', symbol: 'circle' },
  { id: 'd5', symbol: 'diamond' },
  { id: 'd6', symbol: 'star' },
];

export function createInitialDemoState(): DemoGameState {
  return {
    cards: INITIAL_LAYOUT.map((item, idx) => ({
      id: item.id,
      position: idx + 1,
      symbol: item.symbol,
      label: SYMBOL_LABELS[item.symbol],
      matched: false,
    })),
    flippedIds: [],
    moves: 0,
    statusMessage: 'Tap any two cards to find a matching pair.',
  };
}

export function isCardFaceUp(state: DemoGameState, card: DemoCard): boolean {
  return card.matched || state.flippedIds.includes(card.id);
}

export function getCardAccessibleName(
  state: DemoGameState,
  card: DemoCard,
): string {
  if (card.matched) {
    return `Card ${card.position}, ${card.label}, matched`;
  }
  if (state.flippedIds.includes(card.id)) {
    return `Card ${card.position}, ${card.label}, face up`;
  }
  return `Card ${card.position}, face down`;
}

export function getMatchedPairCount(state: DemoGameState): number {
  return state.cards.filter((c) => c.matched).length / 2;
}

export function flipDemoCard(
  state: DemoGameState,
  cardId: string,
): { nextState: DemoGameState; needsMismatchReset: boolean } {
  const target = state.cards.find((c) => c.id === cardId);
  if (
    !target ||
    target.matched ||
    state.flippedIds.includes(cardId) ||
    state.flippedIds.length >= 2
  ) {
    return { nextState: state, needsMismatchReset: false };
  }

  const nextFlipped = [...state.flippedIds, cardId];

  if (nextFlipped.length === 1) {
    return {
      nextState: {
        ...state,
        flippedIds: nextFlipped,
        statusMessage: `Card ${target.position} turned over: ${target.label}. Pick one more card.`,
      },
      needsMismatchReset: false,
    };
  }

  const firstCard = state.cards.find((c) => c.id === nextFlipped[0]);
  const secondCard = target;
  const nextMoves = state.moves + 1;

  if (firstCard && firstCard.symbol === secondCard.symbol) {
    const nextCards = state.cards.map((c) =>
      c.id === firstCard.id || c.id === secondCard.id
        ? { ...c, matched: true }
        : c,
    );
    const matchedPairs = nextCards.filter((c) => c.matched).length / 2;
    const totalPairs = nextCards.length / 2;
    const message =
      matchedPairs === totalPairs
        ? `All ${totalPairs} pairs matched in ${nextMoves} moves.`
        : `Matched ${secondCard.label}! ${matchedPairs} of ${totalPairs} pairs found.`;

    return {
      nextState: {
        cards: nextCards,
        flippedIds: [],
        moves: nextMoves,
        statusMessage: message,
      },
      needsMismatchReset: false,
    };
  }

  return {
    nextState: {
      ...state,
      flippedIds: nextFlipped,
      moves: nextMoves,
      statusMessage: `${firstCard?.label ?? 'First card'} and ${secondCard.label} do not match.`,
    },
    needsMismatchReset: true,
  };
}

export function clearFlippedMismatch(state: DemoGameState): DemoGameState {
  if (state.flippedIds.length < 2) return state;
  return {
    ...state,
    flippedIds: [],
    statusMessage: 'Cards turned back down. Try another pair.',
  };
}
