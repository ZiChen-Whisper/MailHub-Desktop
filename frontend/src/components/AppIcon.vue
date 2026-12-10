<script setup lang="ts">
import inboxIcon from '@gravity-ui/icons/svgs/tray.svg?url';
import mailIcon from '@gravity-ui/icons/svgs/envelope.svg?url';
import composeIcon from '@gravity-ui/icons/svgs/pencil-to-line.svg?url';
import plusIcon from '@gravity-ui/icons/svgs/plus.svg?url';
import searchIcon from '@gravity-ui/icons/svgs/magnifier.svg?url';
import syncIcon from '@gravity-ui/icons/svgs/arrow-rotate-right.svg?url';
import draftIcon from '@gravity-ui/icons/svgs/file-text.svg?url';
import clockIcon from '@gravity-ui/icons/svgs/clock.svg?url';
import settingsIcon from '@gravity-ui/icons/svgs/gear.svg?url';
import chevronIcon from '@gravity-ui/icons/svgs/arrow-right.svg?url';
import downIcon from '@gravity-ui/icons/svgs/chevron-down.svg?url';
import backIcon from '@gravity-ui/icons/svgs/arrow-left.svg?url';
import closeIcon from '@gravity-ui/icons/svgs/xmark.svg?url';
import replyIcon from '@gravity-ui/icons/svgs/arrow-shape-turn-up-left.svg?url';
import forwardIcon from '@gravity-ui/icons/svgs/arrow-shape-turn-up-right.svg?url';
import trashIcon from '@gravity-ui/icons/svgs/trash-bin.svg?url';
import paperclipIcon from '@gravity-ui/icons/svgs/paperclip.svg?url';
import sendIcon from '@gravity-ui/icons/svgs/paper-plane.svg?url';
import shieldIcon from '@gravity-ui/icons/svgs/shield-check.svg?url';
import lockIcon from '@gravity-ui/icons/svgs/lock.svg?url';
import checkIcon from '@gravity-ui/icons/svgs/check.svg?url';
import filterIcon from '@gravity-ui/icons/svgs/sliders.svg?url';
import downloadIcon from '@gravity-ui/icons/svgs/arrow-down-to-line.svg?url';
import fileIcon from '@gravity-ui/icons/svgs/file.svg?url';
import usersIcon from '@gravity-ui/icons/svgs/persons.svg?url';
import arrowIcon from '@gravity-ui/icons/svgs/arrow-right.svg?url';
import infoIcon from '@gravity-ui/icons/svgs/circle-info.svg?url';
import wifiIcon from '@gravity-ui/icons/svgs/signal.svg?url';
import logoutIcon from '@gravity-ui/icons/svgs/arrow-right-from-square.svg?url';
withDefaults(defineProps<{ name: string; size?: number }>(), { size: 20 });
const icons: Record<string, string> = {
  inbox: inboxIcon,
  mail: mailIcon,
  compose: composeIcon,
  plus: plusIcon,
  search: searchIcon,
  sync: syncIcon,
  draft: draftIcon,
  clock: clockIcon,
  settings: settingsIcon,
  chevron: chevronIcon,
  down: downIcon,
  back: backIcon,
  close: closeIcon,
  reply: replyIcon,
  forward: forwardIcon,
  trash: trashIcon,
  paperclip: paperclipIcon,
  send: sendIcon,
  shield: shieldIcon,
  lock: lockIcon,
  check: checkIcon,
  filter: filterIcon,
  download: downloadIcon,
  file: fileIcon,
  users: usersIcon,
  arrow: arrowIcon,
  info: infoIcon,
  wifi: wifiIcon,
  logout: logoutIcon,
};
</script>
<template>
  <span
    aria-hidden="true"
    class="mail-icon"
    :data-mailhub-icon="name"
    :style="{
      width: size + 'px',
      height: size + 'px',
      maskImage: 'url(' + JSON.stringify(icons[name] || icons.mail) + ')',
    }"
  />
</template>
