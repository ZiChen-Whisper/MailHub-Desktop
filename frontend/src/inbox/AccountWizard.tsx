import { Label, Radio, RadioGroup } from '@heroui/react';
import { Stepper } from '@question-bank/ui-pro/stepper';
import type { Schema } from '../workspace';
import { ProviderMark } from './ProviderMark';

export function ConnectionSteps({
  current,
  reauthorize,
}: {
  current: number;
  reauthorize: boolean;
}) {
  const steps = reauthorize ? ['授权与连接', '完成'] : ['选择邮箱', '授权与连接', '完成'];
  return (
    <Stepper
      currentStep={reauthorize ? current - 1 : current}
      aria-label="连接步骤"
      className="connection-steps"
    >
      {steps.map((label) => (
        <Stepper.Step key={label}>
          <Stepper.Indicator />
          <Stepper.Content>
            <Stepper.Title>{label}</Stepper.Title>
          </Stepper.Content>
          <Stepper.Separator />
        </Stepper.Step>
      ))}
    </Stepper>
  );
}

export function ProviderChoices({
  items,
  selected,
  onSelect,
}: {
  items: Schema['Provider'][];
  selected: number;
  onSelect: (index: number) => void;
}) {
  return (
    <RadioGroup
      aria-label="邮箱服务商"
      value={String(selected)}
      onChange={(value) => onSelect(Number(value))}
      className="mail-providers"
    >
      {items.map((item, index) => (
        <Radio key={item.label} value={String(index)}>
          <Radio.Content>
            <span className="mail-provider-name">
              <ProviderMark provider={item} />
              <Label>{item.label}</Label>
            </span>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
          </Radio.Content>
        </Radio>
      ))}
    </RadioGroup>
  );
}
