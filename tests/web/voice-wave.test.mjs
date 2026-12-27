import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../apps/web/src/features/characters/files.js', import.meta.url), 'utf8');
test('voice wave follows the active recording, not the expanded transcript', () => {
  let click, active;
  const box = {
    classList: {
      toggle(name, on) { assert.equal(name, 'voice-playing'); active = on; },
      remove(name) { assert.equal(name, 'voice-playing'); active = false; }
    },
    addEventListener(_, fn) { click = fn; }
  };
  class Clip extends EventTarget {
    play() {}
    pause() { this.dispatchEvent(new Event('pause')); }
  }
  const c = { id: 'a', voiceLines: {daily: [{audio:'a'}, {audio:'b'}, {text:'text only'}]} };
  const ctx = vm.createContext({$:()=>box, Audio:Clip, store:[c], awCur:()=>c.id,
    bgm:{pause(){}}, safeUrl:x=>x, esc:x=>x});
  vm.runInContext(src, ctx);
  const choose = (attr, val) => click({target:{closest:sel=>sel==='['+attr+']'?{getAttribute:()=>val}:null}});
  const line = n => choose('data-bdl', n);
  choose('data-bd','voice');
  line(0);
  const first = ctx.flAudio;
  assert.ok(!active);
  first.dispatchEvent(new Event('playing'));
  assert.ok(active);
  assert.equal(box.innerHTML.match(/class="voice-wave"/g).length, 1);
  first.dispatchEvent(new Event('waiting'));
  assert.ok(!active);
  line(1);
  first.dispatchEvent(new Event('playing'));
  assert.ok(!active);
  ctx.flAudio.dispatchEvent(new Event('playing'));
  first.dispatchEvent(new Event('ended'));
  assert.ok(active);
  ctx.flAudio.dispatchEvent(new Event('ended'));
  assert.ok(!active);
  line(0);
  ctx.flAudio.dispatchEvent(new Event('playing'));
  ctx.flAudio.dispatchEvent(new Event('error'));
  assert.ok(!active);
  assert.match(box.innerHTML, /role="alert"/);
  line(2);
  assert.doesNotMatch(box.innerHTML, /voice-wave/);
  line(1);
  ctx.flAudio.dispatchEvent(new Event('playing'));
  line(1);
  assert.ok(!active);
});
