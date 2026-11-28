import {record} from '../audio.mjs';
// Recognition owns the text. Capture a separate PCM copy only for confirmed playback.
export function browserOriginal(){
 let stop,ended=false,settle;
 const blob=new Promise(resolve=>settle=resolve);
 record(()=>{},audio=>settle(audio)).then(cancel=>{
   stop=cancel;if(ended)stop();
 },()=>settle(null));
 return {blob,finish(){ended=true;stop?.();},cancel(){ended=true;stop?.(true);settle(null);}};
}
