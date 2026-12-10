import { Tag, TagGroup } from '@heroui/react';
import { defineComponent, h, type PropType } from 'vue';
import { bytes, type Draft } from '../workspace';
import { useReactHost } from './useReactHost';
import { attachmentIcon } from './attachmentIcon';

export default defineComponent({
  props: {
    files: { type: Array as PropType<Draft['attachments']>, required: true },
    disabled: Boolean,
  },
  emits: { remove: (ids: string[]) => ids.length > 0 },
  setup(props, { emit }) {
    const host = useReactHost(() => (
      <TagGroup
        aria-label="邮件附件"
        className="compose-attachments"
        size="lg"
        onRemove={props.disabled ? undefined : (keys) => emit('remove', Array.from(keys, String))}
      >
        <TagGroup.List>
          {props.files.map((file) => (
            <Tag
              key={file.fileId}
              id={file.fileId}
              textValue={file.fileName}
              className="attachment-chip"
            >
              <img src={attachmentIcon(file)} alt="" width={26} height={26} className="shrink-0" />
              <span className="attachment-name">
                {file.fileName}
                <small>{bytes(file.byteSize)}</small>
              </span>
              <Tag.RemoveButton aria-label="移除附件" />
            </Tag>
          ))}
        </TagGroup.List>
      </TagGroup>
    ));
    return () => h('div', { ref: host, class: 'react-slot-host' });
  },
});
