const formats = [
  ['docx', 'doc docx docm dot dotx dotm', 'application/msword application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['xlsx', 'xls xlsx xlsm xlsb xlt xltx xltm', 'application/vnd.ms-excel application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['pptx', 'ppt pptx pptm pps ppsx ppsm pot potx potm', 'application/vnd.ms-powerpoint application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ['pdf', 'pdf', 'application/pdf'],
  ['csv', 'csv', 'text/csv'],
  ['spreadsheet', 'ods numbers tsv', 'application/vnd.oasis.opendocument.spreadsheet text/tab-separated-values'],
  ['presentation', 'odp key', 'application/vnd.oasis.opendocument.presentation'],
  ['rtf', 'odt rtf pages epub', 'application/vnd.oasis.opendocument.text application/rtf text/rtf application/epub+zip'],
  ['zip', 'zip', 'application/zip application/x-zip-compressed'],
  ['archive', '7z rar gz bz2 xz tar tgz tbz2', 'application/gzip application/x-7z-compressed application/vnd.rar application/x-rar-compressed application/x-tar'],
  ['vector', 'svg svgz ai eps', 'image/svg+xml'],
  ['photo', 'jpg jpeg png gif bmp webp avif heic heif tif tiff ico', 'image/*'],
  ['audio', 'mp3 wav flac ogg oga opus m4a aac aiff wma', 'audio/*'],
  ['video', 'mp4 mov webm mkv avi m4v mpg mpeg wmv', 'video/*'],
  ['calendar', 'ics ical ifb vcs', 'text/calendar'],
  ['email', 'eml msg oft', 'message/rfc822 application/vnd.ms-outlook'],
  ['html', 'htm html mht mhtml', 'text/html'],
  ['code', 'json xml yml yaml js ts tsx jsx css py sh java c cpp cs sql', 'application/json application/xml text/xml text/javascript'],
  ['txt', 'txt text md markdown log', 'text/*'],
] as const;

const byExtension = new Map<string, string>();
const byMime = new Map<string, string>();
for (const [icon, extensions, mimeTypes] of formats) {
  for (const extension of extensions.split(' ')) byExtension.set(extension, icon);
  for (const mime of mimeTypes.split(' ')) byMime.set(mime, icon);
}

export function attachmentIcon(file: { fileName: string; mimeType?: string }) {
  const extension = /\.([^.\s]+)$/.exec(file.fileName.trim())?.[1].toLowerCase() ?? '';
  const mime = file.mimeType?.split(';')[0].trim().toLowerCase() ?? '';
  const family = mime.split('/')[0] + '/*';
  const icon = byExtension.get(extension) ?? byMime.get(mime) ?? byMime.get(family) ?? 'genericfile';
  return `${import.meta.env.BASE_URL}attachment-icons/${icon}.svg`;
}
