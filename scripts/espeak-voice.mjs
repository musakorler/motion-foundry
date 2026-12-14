// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright 2026 Motion Foundry contributors
// This standalone program is free software under the GNU GPL v3 or later.
// It comes WITHOUT ANY WARRANTY. See espeak-COPYING for the license.
// Usage: node scripts/espeak-voice.mjs tr-female < text.txt > voice.wav
import {readFileSync} from 'node:fs';
import espeak from '../node_modules/espeak-ng/dist/espeak-ng.js';

// language + voice variant, words per minute, pitch, amplitude
const styles = new Map([
 ['tr-female',['tr+f5',160,43,88]],
 ['tr-male',['tr+m3',158,53,85]],
 ['en-female',['en-us+f3',155,45,88]],
 ['en-male',['en-us+m4',150,54,85]]
]);
const style = styles.get(process.argv[2]);
let text='';
process.stdin.setEncoding('utf8');
for await(const chunk of process.stdin){
 text+=chunk;
 if(text.length>502)throw Error('Maximum 500 characters.');
}
text=text.trim();
if(!style||!text||text.length>500||/[\x00-\x1f<>\[\]]/.test(text))
 throw Error('Select a voice and supply one line of plain text on stdin.');

const [voice,speed,pitch,amplitude]=style;
const synth=await espeak({
 // The WASM process only sees its virtual filesystem and a stable argv[0].
 thisProgram:'./espeak-ng',
 wasmBinary:readFileSync(new URL('../node_modules/espeak-ng/dist/espeak-ng.wasm',import.meta.url)),
 arguments:['-D','-v',voice,'-s',String(speed),'-p',String(pitch),'-a',String(amplitude),
  '-b','1','-w','speech.wav','--',text]
});
// Emscripten's output is memory-only. The caller receives a standard PCM WAV.
process.stdout.write(synth.FS.readFile('speech.wav'));
