<script setup lang="ts">
import { useAttrs } from 'vue';
import { createElement } from 'react';
import { Input, InputGroup, TextArea } from '@heroui/react';
import { useReactHost } from './useReactHost';
defineOptions({ inheritAttrs: false });
const props = defineProps<{
  modelValue: string | number;
  multiline?: boolean;
  suffix?: string;
  disabled?: boolean;
  required?: boolean;
  modelModifiers?: { number?: boolean };
}>();
const emit = defineEmits<{
  'update:modelValue': [value: string | number];
  input: [event: Event];
}>();
const attrs = useAttrs();
const host = useReactHost(() => {
  const {
    class: classes,
    minlength,
    maxlength,
    autocomplete,
    ...rest
  } = Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'style'));
  const options = {
    ...rest,
    className: String(classes || ''),
    disabled: props.disabled,
    required: props.required,
    minLength: minlength == null ? undefined : Number(minlength),
    maxLength: maxlength == null ? undefined : Number(maxlength),
    autoComplete: autocomplete as string | undefined,
    value: props.modelValue,
    onChange: (e: {
      currentTarget: HTMLInputElement | HTMLTextAreaElement;
      nativeEvent: Event;
    }) => {
      const value = e.currentTarget.value;
      emit(
        'update:modelValue',
        props.modelModifiers?.number && value !== '' ? Number(value) : value,
      );
      emit('input', e.nativeEvent);
    },
  };
  if (props.suffix) {
    return createElement(
      InputGroup,
      { className: 'mail-unit-field' },
      createElement(InputGroup.Input, options),
      createElement(InputGroup.Suffix, {}, props.suffix),
    );
  }
  return props.multiline ? createElement(TextArea, options) : createElement(Input, options);
});
</script>
<template><span ref="host" class="react-slot-host" /></template>
