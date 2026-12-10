const images = [
  'green-dark',
  'blue-dark',
  'orange',
  'black',
  'sky',
  'emerald',
  'purple',
  'indigo',
  'red',
];
export function senderImage(identity: string) {
  const hash = Array.from(identity).reduce(
    (value, char) => (value * 31 + char.charCodeAt(0)) >>> 0,
    0,
  );
  return '/avatars/' + images[hash % images.length] + '.jpg';
}
