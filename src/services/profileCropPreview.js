const preview = document.querySelector('[data-crop-preview]');
const input = preview.querySelector('input[type=file]');
const controls = preview.querySelector('fieldset');
const error = preview.querySelector('[role=alert]');
const images = [...preview.querySelectorAll('img')];
const [zoom, horizontal, vertical] = controls.querySelectorAll('input[type=range]');
let photoUrl;

function frame() {
  const { naturalWidth, naturalHeight } = images[0];
  const scale = Number(zoom.value) / Math.min(naturalWidth, naturalHeight);
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  for (const image of images) {
    image.style.width = width + '%';
    image.style.height = height + '%';
    image.style.left = (100 - width) * horizontal.value / 100 + '%';
    image.style.top = (100 - height) * vertical.value / 100 + '%';
  }
}

function clearPhoto() {
  input.value = '';
  releasePreview();
}

function releasePreview() {
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = undefined;
  controls.hidden = true;
  error.hidden = true;
  for (const image of images) image.removeAttribute('src');
}

input.addEventListener('change', async () => {
  const file = input.files[0];
  if (!file) return;
  releasePreview();
  const url = URL.createObjectURL(file);
  photoUrl = url;
  try {
    for (const image of images) image.src = url;
    await images[0].decode();
    if (photoUrl !== url) return;
    for (const range of [zoom, horizontal, vertical]) range.value = range.defaultValue;
    frame();
    controls.hidden = false;
  } catch {
    if (photoUrl !== url) return;
    clearPhoto();
    error.hidden = false;
  }
});

controls.addEventListener('input', frame);
controls.querySelector('button').addEventListener('click', clearPhoto);
window.addEventListener('pagehide', clearPhoto);
