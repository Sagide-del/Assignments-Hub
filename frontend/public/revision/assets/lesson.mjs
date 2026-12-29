const video = document.querySelector('.theatre video'), audio = document.querySelector('.theatre audio');
// Captions come from the written lesson on the same page, so the two always match.
const lines = [...document.querySelectorAll('[data-line]')].map((p) => ({ start: Number(p.dataset.line), text: p.textContent }));
if (window.VTTCue) {
  const track = video.addTextTrack('captions', 'English', 'en');
  // A caption ends when the next one starts, or when its part of the lesson ends.
  const parts = [...document.querySelectorAll('[data-at]')].map((button) => Number(button.dataset.at));
  lines.forEach((line, i) => track.addCue(new VTTCue(line.start, Math.min(lines[i + 1]?.start ?? line.start + 8, parts.find((at) => at > line.start) ?? Infinity), line.text)));
  track.mode = 'showing';
}
video.addEventListener('play', () => audio.pause());
audio.addEventListener('play', () => video.pause());

const chapters = document.querySelector('.chapters'), buttons = [...chapters.querySelectorAll('button')];
chapters.hidden = false;
const at = (button) => Number(button.dataset.at);
for (const button of buttons) button.addEventListener('click', () => {
  const go = () => { video.currentTime = at(button) + 0.05; };
  if (video.readyState) go(); else video.addEventListener('loadedmetadata', go, { once: true });
  video.play().catch(() => { /* The player shows its own message if the film cannot load. */ });
  video.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});
video.addEventListener('timeupdate', () => {
  const now = buttons.findLast?.((button) => video.currentTime >= at(button));
  for (const button of buttons) if (button === now) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current');
});

const find = document.querySelector('[data-find]'), reply = find.querySelector('[data-reply]'), parts = [...find.querySelectorAll('[data-part]')];
find.hidden = false;
function pick(part) {
  const right = part.dataset.part === find.dataset.find;
  for (const other of parts) delete other.dataset.picked;
  part.dataset.picked = right ? 'yes' : 'no';
  reply.textContent = part.dataset.note + (right ? '' : ' Try again.');
}
for (const part of parts) {
  part.addEventListener('click', () => pick(part));
  part.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(part); } });
}
