const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const root = path.join(__dirname, '..');
test('file protocol bundle exactly matches canonical JSON', () => {
  execFileSync(process.execPath, [path.join(root, 'scripts/build-presets.cjs'), '--check']);
});
test('all preset metadata item counts match data', () => {
  const index = JSON.parse(fs.readFileSync(path.join(root, 'presets/index.json'), 'utf8'));
  let total = 0;
  for (const meta of Object.values(index.presets)) {
    const data = JSON.parse(fs.readFileSync(path.join(root, 'presets', meta.file), 'utf8'));
    assert.equal(meta.item_count, data.items.length, meta.file);
    total += data.items.length;
  }
  assert.equal(Object.keys(index.presets).length, 28);
  assert.equal(total, 398);
});
test('external scripts have SRI and runtime CSS is local', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /cdn\.tailwindcss/);
  for (const script of html.matchAll(/<script\b[^>]*src="https:[^>]*>/g)) {
    assert.match(script[0], /integrity="sha(?:384|512)-[A-Za-z0-9+/=]+"/);
    assert.match(script[0], /crossorigin="anonymous"/);
  }
  assert.doesNotMatch(html, /\son\w+=/);
  assert.match(html, /script-src 'self' https:\/\/cdnjs\.cloudflare\.com;/);
  assert.doesNotMatch(html, /unsafe-eval/);
});

test('IME candidate keys neither close the dialog nor save a new name', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  let capture, keydown, saves = 0, closes = 0;
  const context = {
    document: {
      addEventListener(type, fn) { capture = fn; },
      querySelector() { return {}; }
    },
    nameEditInput: {addEventListener(type, fn) { keydown = fn; }},
    nameEditSaveBtn: {click() { saves++; }},
    modalBackdrop: {}, closeDialog() { closes++; }
  };
  const captureCode = app.slice(app.indexOf('function isImeKey'));
  const nameCode = app.slice(app.indexOf("nameEditInput.addEventListener('keydown'"));
  require('node:vm').runInNewContext(
    captureCode.split('}, true);')[0] + '}, true);\n' + nameCode.split('\n  });')[0] + '\n  });', context);
  for (const key of ['Enter', 'Escape']) {
    for (const flags of [{isComposing: true}, {keyCode: 229}]) {
      const event = {key, ...flags, preventDefault: assert.fail, stopImmediatePropagation: assert.fail};
      capture(event);
      keydown(event);
    }
  }
  assert.equal(closes, 0);
  assert.equal(saves, 0);
  keydown({key: 'Enter', preventDefault() {}});
  capture({key: 'Escape', preventDefault() {}, stopImmediatePropagation() {}});
  assert.equal(saves, 1);
  assert.equal(closes, 1);
});
