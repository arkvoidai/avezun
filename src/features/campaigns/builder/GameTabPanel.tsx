import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type ChangeEvent } from 'react';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { Input } from '@/components/Input';
import { Select } from '@/components/Select';
import {
  GAME_FORMAT_DESCRIPTIONS,
  GAME_FORMAT_LABELS,
  getStaffSignedAssetUrl,
  uploadCampaignBrandAsset,
} from '@/features/campaigns/campaignFormatLabels';
import { buildDefaultConfig } from '@/lib/campaignValidation';
import type { ConfigJson, GameFormat, MemoryMatchPair } from '@/lib/schemas';

export interface GameTabPanelProps {
  config: ConfigJson;
  orgId: string;
  campaignId: string;
  canEdit: boolean;
  onChange: (next: ConfigJson) => void;
}

function clampInt(raw: string, min: number, max: number, fallback: number): number {
  const num = Number.parseInt(raw, 10);
  if (Number.isNaN(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function syncPairsCount(
  currentPairs: MemoryMatchPair[] | undefined,
  pairCount: number,
): MemoryMatchPair[] {
  const existing = currentPairs ?? [];
  const next: MemoryMatchPair[] = [];
  for (let i = 0; i < pairCount; i += 1) {
    const item = existing[i];
    next.push(
      item ?? {
        id: `pair-${i + 1}`,
        label: `Pair ${i + 1}`,
      },
    );
  }
  return next;
}

export function GameTabPanel({
  config,
  orgId,
  campaignId,
  canEdit,
  onChange,
}: GameTabPanelProps) {
  const [uploadingPairIndex, setUploadingPairIndex] = useState<number | null>(
    null,
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pairImageUrls, setPairImageUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (config.format !== 'memory_match' || !config.game_settings.pairs) {
      return;
    }
    let active = true;
    const paths = config.game_settings.pairs
      .map((p) => p.image_path)
      .filter((p): p is string => Boolean(p));

    if (paths.length === 0) return;

    void Promise.all(
      paths.map(async (path) => ({
        path,
        url: await getStaffSignedAssetUrl(path),
      })),
    ).then((results) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const item of results) {
        if (item.url) {
          next[item.path] = item.url;
        }
      }
      setPairImageUrls((prev) => ({ ...prev, ...next }));
    });

    return () => {
      active = false;
    };
  }, [config]);

  function handleFormatChange(nextFormat: GameFormat) {
    if (nextFormat === config.format || !canEdit) return;
    const fresh = buildDefaultConfig(nextFormat, config.brand.accent);
    onChange({
      ...fresh,
      brand: config.brand,
      lead_form: config.lead_form,
      consent: config.consent,
      schedule: config.schedule,
      prizes_text: config.prizes_text,
    });
  }

  async function handlePairImageUpload(
    index: number,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || config.format !== 'memory_match' || !canEdit) return;

    setUploadError(null);
    setUploadingPairIndex(index);
    try {
      const uploaded = await uploadCampaignBrandAsset({
        orgId,
        campaignId,
        file,
      });
      setPairImageUrls((prev) => ({
        ...prev,
        [uploaded.path]: uploaded.signedUrl,
      }));
      const pairs = syncPairsCount(
        config.game_settings.pairs,
        config.game_settings.pair_count,
      );
      const current = pairs[index] ?? {
        id: `pair-${index + 1}`,
        label: `Pair ${index + 1}`,
      };
      pairs[index] = {
        ...current,
        image_path: uploaded.path,
      };
      onChange({
        ...config,
        game_settings: {
          ...config.game_settings,
          pairs,
        },
      });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Could not upload pair image.',
      );
    } finally {
      setUploadingPairIndex(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Select
          label="Game format"
          disabled={!canEdit}
          value={config.format}
          onValueChange={(value) => handleFormatChange(value as GameFormat)}
          options={(
            [
              'memory_match',
              'quiz',
              'reaction_tap',
              'catch_and_dodge',
            ] as const
          ).map((fmt) => ({
            value: fmt,
            label: GAME_FORMAT_LABELS[fmt],
          }))}
        />
        <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
          {GAME_FORMAT_DESCRIPTIONS[config.format]}
        </p>
      </div>

      {config.format === 'memory_match' ? (
        <div className="space-y-5 pt-4 border-t border-[var(--surface-line)]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Grid size (cards)"
              type="number"
              min={4}
              max={20}
              step={2}
              disabled={!canEdit}
              hint={`4–20 cards (${config.game_settings.pair_count} pairs)`}
              value={config.game_settings.pair_count * 2}
              onChange={(event) => {
                const cards = clampInt(event.target.value, 4, 20, 8);
                const pairCount = Math.max(2, Math.min(10, Math.round(cards / 2)));
                onChange({
                  ...config,
                  game_settings: {
                    ...config.game_settings,
                    pair_count: pairCount,
                    pairs: syncPairsCount(config.game_settings.pairs, pairCount),
                  },
                });
              }}
            />

            <Input
              label="Time limit (seconds)"
              type="number"
              min={15}
              max={300}
              disabled={!canEdit}
              hint="15–300 seconds"
              value={config.game_settings.time_limit_sec}
              onChange={(event) =>
                onChange({
                  ...config,
                  game_settings: {
                    ...config.game_settings,
                    time_limit_sec: clampInt(event.target.value, 15, 300, 60),
                  },
                })
              }
            />

            <Input
              label="Max attempts (optional)"
              type="number"
              min={8}
              max={100}
              disabled={!canEdit}
              hint="8–100 flip attempts"
              value={config.game_settings.max_attempts ?? 20}
              onChange={(event) =>
                onChange({
                  ...config,
                  game_settings: {
                    ...config.game_settings,
                    max_attempts: clampInt(event.target.value, 8, 100, 20),
                  },
                })
              }
            />
          </div>

          <div className="space-y-3 pt-4 border-t border-[var(--surface-line)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[var(--surface-fg)]">
                  Card pairs ({config.game_settings.pair_count})
                </h3>
                <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                  Enter a short label or upload a PNG, JPEG, or WebP image (max 1 MB) for each pair.
                </p>
              </div>
            </div>

            {uploadError ? (
              <p
                role="alert"
                className="text-[length:var(--text-small)] font-medium text-[var(--status-error-fg)]"
              >
                {uploadError}
              </p>
            ) : null}

            <div className="space-y-3">
              {syncPairsCount(
                config.game_settings.pairs,
                config.game_settings.pair_count,
              ).map((pair, index) => {
                const signedUrl = pair.image_path
                  ? pairImageUrls[pair.image_path]
                  : undefined;
                return (
                  <div
                    key={pair.id}
                    className="flex flex-col sm:flex-row sm:items-end gap-3 pb-3 border-b border-[var(--surface-line)] last:border-b-0"
                  >
                    <div className="flex-1 min-w-0">
                      <Input
                        label={`Pair ${index + 1} label`}
                        maxLength={40}
                        disabled={!canEdit}
                        value={pair.label}
                        onChange={(event) => {
                          const nextPairs = syncPairsCount(
                            config.game_settings.pairs,
                            config.game_settings.pair_count,
                          );
                          const current = nextPairs[index] ?? {
                            id: `pair-${index + 1}`,
                            label: `Pair ${index + 1}`,
                          };
                          nextPairs[index] = {
                            ...current,
                            label: event.target.value,
                          };
                          onChange({
                            ...config,
                            game_settings: {
                              ...config.game_settings,
                              pairs: nextPairs,
                            },
                          });
                        }}
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {signedUrl ? (
                        <img
                          src={signedUrl}
                          alt={`Pair ${index + 1}`}
                          className="h-11 w-11 rounded-[8px] object-cover border border-[var(--surface-line)]"
                        />
                      ) : null}
                      {canEdit ? (
                        <label className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--surface-line-control)] bg-[var(--surface-card)] px-3.5 py-2 text-[length:var(--text-small)] font-medium text-[var(--surface-fg)] cursor-pointer hover:border-[var(--surface-fg)] whitespace-nowrap">
                          <ImagePlus
                            aria-hidden="true"
                            className="h-4 w-4"
                            strokeWidth={1.5}
                          />
                          <span>
                            {uploadingPairIndex === index
                              ? 'Uploading...'
                              : pair.image_path
                                ? 'Replace image'
                                : 'Upload image'}
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="sr-only"
                            disabled={uploadingPairIndex === index}
                            onChange={(event) =>
                              void handlePairImageUpload(index, event)
                            }
                          />
                        </label>
                      ) : null}
                      {canEdit && pair.image_path ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Remove image for pair ${index + 1}`}
                          onClick={() => {
                            const nextPairs = syncPairsCount(
                              config.game_settings.pairs,
                              config.game_settings.pair_count,
                            );
                            const current = nextPairs[index] ?? {
                              id: `pair-${index + 1}`,
                              label: `Pair ${index + 1}`,
                            };
                            const rest = { ...current };
                            delete rest.image_path;
                            nextPairs[index] = {
                              ...rest,
                              label: rest.label || `Pair ${index + 1}`,
                            };
                            onChange({
                              ...config,
                              game_settings: {
                                ...config.game_settings,
                                pairs: nextPairs,
                              },
                            });
                          }}
                        >
                          <Trash2
                            aria-hidden="true"
                            className="h-4 w-4"
                            strokeWidth={1.5}
                          />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {config.format === 'quiz' ? (
        <div className="space-y-5 pt-4 border-t border-[var(--surface-line)]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Time per question (seconds)"
              type="number"
              min={5}
              max={120}
              disabled={!canEdit}
              hint="5–120 seconds"
              value={config.game_settings.time_per_question_sec}
              onChange={(event) =>
                onChange({
                  ...config,
                  game_settings: {
                    ...config.game_settings,
                    time_per_question_sec: clampInt(
                      event.target.value,
                      5,
                      120,
                      20,
                    ),
                  },
                })
              }
            />

            <Input
              label="Points per correct answer"
              type="number"
              min={10}
              max={1000}
              disabled={!canEdit}
              hint="10–1000 points"
              value={config.game_settings.points_per_correct ?? 100}
              onChange={(event) =>
                onChange({
                  ...config,
                  game_settings: {
                    ...config.game_settings,
                    points_per_correct: clampInt(
                      event.target.value,
                      10,
                      1000,
                      100,
                    ),
                  },
                })
              }
            />
          </div>

          <Checkbox
            label="Award speed bonus"
            description="Grant extra points for faster correct answers."
            disabled={!canEdit}
            checked={config.game_settings.speed_bonus ?? true}
            onCheckedChange={(checked) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  speed_bonus: checked,
                },
              })
            }
          />

          <div className="space-y-4 pt-4 border-t border-[var(--surface-line)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[var(--surface-fg)]">
                  Questions ({config.game_settings.questions.length} / 15)
                </h3>
                <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                  2–15 questions, 2–4 options each, one correct answer.
                </p>
              </div>
              {canEdit && config.game_settings.questions.length < 15 ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onChange({
                      ...config,
                      game_settings: {
                        ...config.game_settings,
                        questions: [
                          ...config.game_settings.questions,
                          {
                            prompt: `Question ${config.game_settings.questions.length + 1}`,
                            options: ['Option A', 'Option B'],
                            correct_index: 0,
                          },
                        ],
                      },
                    })
                  }
                >
                  <Plus
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.75}
                  />
                  Add question
                </Button>
              ) : null}
            </div>

            <div className="space-y-5">
              {config.game_settings.questions.map((question, qIdx) => (
                <div
                  key={`question-${qIdx}`}
                  className="space-y-3 pb-5 border-b border-[var(--surface-line)] last:border-b-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[length:var(--text-small)] font-semibold text-[var(--surface-fg)]">
                      Question {qIdx + 1}
                    </span>
                    {canEdit && config.game_settings.questions.length > 2 ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove question ${qIdx + 1}`}
                        onClick={() => {
                          const nextQuestions =
                            config.game_settings.questions.filter(
                              (_, i) => i !== qIdx,
                            );
                          onChange({
                            ...config,
                            game_settings: {
                              ...config.game_settings,
                              questions: nextQuestions,
                            },
                          });
                        }}
                      >
                        <Trash2
                          aria-hidden="true"
                          className="h-4 w-4"
                          strokeWidth={1.5}
                        />
                        Remove
                      </Button>
                    ) : null}
                  </div>

                  <Input
                    label="Prompt"
                    maxLength={200}
                    disabled={!canEdit}
                    value={question.prompt}
                    onChange={(event) => {
                      const nextQuestions = [...config.game_settings.questions];
                      nextQuestions[qIdx] = {
                        ...question,
                        prompt: event.target.value,
                      };
                      onChange({
                        ...config,
                        game_settings: {
                          ...config.game_settings,
                          questions: nextQuestions,
                        },
                      });
                    }}
                  />

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[length:var(--text-small)] font-medium text-[var(--surface-fg)]">
                        Options (select the correct one)
                      </span>
                      {canEdit && question.options.length < 4 ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const nextQuestions = [
                              ...config.game_settings.questions,
                            ];
                            nextQuestions[qIdx] = {
                              ...question,
                              options: [
                                ...question.options,
                                `Option ${question.options.length + 1}`,
                              ],
                            };
                            onChange({
                              ...config,
                              game_settings: {
                                ...config.game_settings,
                                questions: nextQuestions,
                              },
                            });
                          }}
                        >
                          Add option
                        </Button>
                      ) : null}
                    </div>

                    {question.options.map((opt, optIdx) => (
                      <div
                        key={`q-${qIdx}-opt-${optIdx}`}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="radio"
                          name={`quiz-correct-${qIdx}`}
                          aria-label={`Mark option ${optIdx + 1} as correct for question ${qIdx + 1}`}
                          disabled={!canEdit}
                          checked={question.correct_index === optIdx}
                          onChange={() => {
                            const nextQuestions = [
                              ...config.game_settings.questions,
                            ];
                            nextQuestions[qIdx] = {
                              ...question,
                              correct_index: optIdx,
                            };
                            onChange({
                              ...config,
                              game_settings: {
                                ...config.game_settings,
                                questions: nextQuestions,
                              },
                            });
                          }}
                          className="h-5 w-5 accent-[var(--blue)] cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          aria-label={`Question ${qIdx + 1} option ${optIdx + 1}`}
                          maxLength={120}
                          disabled={!canEdit}
                          value={opt}
                          onChange={(event) => {
                            const nextQuestions = [
                              ...config.game_settings.questions,
                            ];
                            const nextOpts = [...question.options];
                            nextOpts[optIdx] = event.target.value;
                            nextQuestions[qIdx] = {
                              ...question,
                              options: nextOpts,
                            };
                            onChange({
                              ...config,
                              game_settings: {
                                ...config.game_settings,
                                questions: nextQuestions,
                              },
                            });
                          }}
                          className="min-h-[44px] flex-1 rounded-[var(--radius-control)] border border-[var(--surface-line-control)] bg-[var(--surface-bg)] px-3 py-2 text-base text-[var(--surface-fg)]"
                        />
                        {canEdit && question.options.length > 2 ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Remove option ${optIdx + 1}`}
                            onClick={() => {
                              const nextOpts = question.options.filter(
                                (_, i) => i !== optIdx,
                              );
                              const nextCorrect =
                                question.correct_index >= nextOpts.length
                                  ? nextOpts.length - 1
                                  : question.correct_index;
                              const nextQuestions = [
                                ...config.game_settings.questions,
                              ];
                              nextQuestions[qIdx] = {
                                ...question,
                                options: nextOpts,
                                correct_index: Math.max(0, nextCorrect),
                              };
                              onChange({
                                ...config,
                                game_settings: {
                                  ...config.game_settings,
                                  questions: nextQuestions,
                                },
                              });
                            }}
                          >
                            <Trash2
                              aria-hidden="true"
                              className="h-4 w-4"
                              strokeWidth={1.5}
                            />
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {config.format === 'reaction_tap' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--surface-line)]">
          <Input
            label="Rounds"
            type="number"
            min={5}
            max={20}
            disabled={!canEdit}
            hint="5–20 rounds"
            value={config.game_settings.rounds}
            onChange={(event) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  rounds: clampInt(event.target.value, 5, 20, 8),
                },
              })
            }
          />

          <Input
            label="Target size (px)"
            type="number"
            min={44}
            max={160}
            disabled={!canEdit}
            hint="44–160 px diameter"
            value={config.game_settings.target_size_px ?? 72}
            onChange={(event) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  target_size_px: clampInt(event.target.value, 44, 160, 72),
                },
              })
            }
          />

          <Select
            label="Speed curve"
            disabled={!canEdit}
            value={config.game_settings.speed_curve ?? 'ramp'}
            onValueChange={(value) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  speed_curve: value as 'steady' | 'ramp' | 'burst',
                },
              })
            }
            options={[
              { value: 'steady', label: 'Steady pace' },
              { value: 'ramp', label: 'Progressive ramp' },
              { value: 'burst', label: 'Fast burst' },
            ]}
          />

          <Input
            label="Target window (ms)"
            type="number"
            min={200}
            max={3000}
            step={50}
            disabled={!canEdit}
            hint="200–3000 ms visible time"
            value={config.game_settings.target_window_ms}
            onChange={(event) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  target_window_ms: clampInt(event.target.value, 200, 3000, 900),
                },
              })
            }
          />

          <Input
            label="Min delay (ms)"
            type="number"
            min={300}
            max={5000}
            step={100}
            disabled={!canEdit}
            hint="300–5000 ms"
            value={config.game_settings.min_delay_ms}
            onChange={(event) => {
              const minDelay = clampInt(event.target.value, 300, 5000, 600);
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  min_delay_ms: minDelay,
                  max_delay_ms: Math.max(
                    minDelay,
                    config.game_settings.max_delay_ms,
                  ),
                },
              });
            }}
          />

          <Input
            label="Max delay (ms)"
            type="number"
            min={500}
            max={8000}
            step={100}
            disabled={!canEdit}
            hint={`>= min delay (${config.game_settings.min_delay_ms}–8000 ms)`}
            value={config.game_settings.max_delay_ms}
            onChange={(event) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  max_delay_ms: clampInt(
                    event.target.value,
                    Math.max(500, config.game_settings.min_delay_ms),
                    8000,
                    2200,
                  ),
                },
              })
            }
          />
        </div>
      ) : null}

      {config.format === 'catch_and_dodge' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--surface-line)]">
          <Input
            label="Duration (seconds)"
            type="number"
            min={20}
            max={90}
            disabled={!canEdit}
            hint="20–90 seconds"
            value={config.game_settings.duration_sec}
            onChange={(event) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  duration_sec: clampInt(event.target.value, 20, 90, 45),
                },
              })
            }
          />

          <Input
            label="Number of lives"
            type="number"
            min={1}
            max={5}
            disabled={!canEdit}
            hint="1–5 lives"
            value={config.game_settings.lives ?? 3}
            onChange={(event) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  lives: clampInt(event.target.value, 1, 5, 3),
                },
              })
            }
          />

          <Select
            label="Speed curve"
            disabled={!canEdit}
            value={config.game_settings.speed_curve ?? 'ramp'}
            onValueChange={(value) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  speed_curve: value as 'steady' | 'ramp' | 'intense',
                },
              })
            }
            options={[
              { value: 'steady', label: 'Steady speed' },
              { value: 'ramp', label: 'Gradual ramp' },
              { value: 'intense', label: 'Intense finale' },
            ]}
          />

          <Input
            label="Base speed (1–10)"
            type="number"
            min={1}
            max={10}
            disabled={!canEdit}
            hint="1 (calm) – 10 (fast)"
            value={config.game_settings.speed}
            onChange={(event) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  speed: clampInt(event.target.value, 1, 10, 5),
                },
              })
            }
          />

          <Input
            label="Spawn interval (ms)"
            type="number"
            min={250}
            max={2000}
            step={50}
            disabled={!canEdit}
            hint="250–2000 ms"
            value={config.game_settings.spawn_interval_ms}
            onChange={(event) =>
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  spawn_interval_ms: clampInt(
                    event.target.value,
                    250,
                    2000,
                    650,
                  ),
                },
              })
            }
          />

          <Input
            label="Hazard ratio (0–0.8)"
            type="number"
            min={0}
            max={0.8}
            step={0.05}
            disabled={!canEdit}
            hint="0.00–0.80 share of falling items"
            value={config.game_settings.hazard_ratio}
            onChange={(event) => {
              const parsed = Number.parseFloat(event.target.value);
              const clamped = Number.isNaN(parsed)
                ? 0.3
                : Math.max(0, Math.min(0.8, Math.round(parsed * 100) / 100));
              onChange({
                ...config,
                game_settings: {
                  ...config.game_settings,
                  hazard_ratio: clamped,
                },
              });
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
