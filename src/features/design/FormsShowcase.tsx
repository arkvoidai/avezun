import { useState } from 'react';
import { Checkbox } from '@/components/Checkbox';
import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { Input } from '@/components/Input';
import { RadioGroup } from '@/components/Radio';
import { Section } from '@/components/Section';
import { Select } from '@/components/Select';
import { Textarea } from '@/components/Textarea';
import { Toggle } from '@/components/Toggle';

const FORMAT_OPTIONS = [
  { value: 'memory', label: 'Memory match' },
  { value: 'quiz', label: 'Quiz' },
  { value: 'reaction', label: 'Reaction tap' },
  { value: 'disabled', label: 'Unavailable format', disabled: true },
];

function FormControlsBlock({ tone }: { tone: 'light' | 'dark' }) {
  const [toggleOn, setToggleOn] = useState(true);
  const [checked, setChecked] = useState(true);
  const [radioVal, setRadioVal] = useState('opt-in');

  return (
    <div
      data-tone={tone}
      data-surface={tone === 'dark' ? 'stage' : undefined}
      className="rounded-[var(--radius-card-lg)] bg-[var(--surface-bg)] text-[var(--surface-fg)] p-6 sm:p-8 shadow-[var(--shadow-card)] space-y-5"
    >
      <Eyebrow>
        {tone === 'dark' ? 'Dark Stage Forms' : 'Light Workspace Forms'}
      </Eyebrow>

      <Input
        label="Campaign title"
        placeholder="Autumn Dealer Launch"
        hint="Shown on the participant start card."
      />
      <Input
        label="Slug (error state)"
        defaultValue="bad slug!"
        error="Use lowercase letters, numbers, and hyphens only."
      />
      <Input label="Disabled field" defaultValue="Read-only value" disabled />

      <Textarea
        label="Consent notice"
        placeholder="By entering your email you consent to event follow-up."
      />
      <Textarea
        label="Disabled notes"
        defaultValue="Locked after campaign publish."
        disabled
      />

      <Select
        label="Game format"
        options={FORMAT_OPTIONS}
        defaultValue="memory"
      />
      <Select
        label="Disabled select"
        options={FORMAT_OPTIONS}
        placeholder="Cannot change"
        disabled
      />

      <div className="space-y-2">
        <Checkbox
          label="Require explicit consent"
          description="Checked state"
          checked={checked}
          onCheckedChange={setChecked}
        />
        <Checkbox label="Unchecked optional field" />
        <Checkbox label="Disabled checkbox" disabled />
      </div>

      <RadioGroup
        legend="Lead capture mode"
        name={`lead-mode-${tone}`}
        value={radioVal}
        onValueChange={setRadioVal}
        options={[
          { value: 'opt-in', label: 'Optional opt-in after play' },
          { value: 'anonymous', label: 'Anonymous play only' },
          { value: 'locked', label: 'Disabled option', disabled: true },
        ]}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Toggle
          pressed={toggleOn}
          onPressedChange={setToggleOn}
          aria-label="Big-screen mirror"
        >
          {toggleOn ? 'Mirror: On' : 'Mirror: Off'}
        </Toggle>
        <Toggle pressed={false} aria-label="Sound effects">
          Unpressed
        </Toggle>
        <Toggle disabled aria-label="Disabled toggle">
          Disabled
        </Toggle>
      </div>
    </div>
  );
}

export function FormsShowcase() {
  return (
    <Section tone="alt" padding="md" aria-labelledby="gallery-forms">
      <Container size="visual" className="space-y-6">
        <Headline id="gallery-forms" as="h2" size="card">
          Form Controls &amp; Toggles
        </Headline>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <FormControlsBlock tone="light" />
          <FormControlsBlock tone="dark" />
        </div>
      </Container>
    </Section>
  );
}
