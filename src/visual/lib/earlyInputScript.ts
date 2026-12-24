/** Runs in the page head. Kept apart from the hook, because the layout is a server component. See earlyInput.ts. */
export const EARLY_INPUT_SCRIPT = `(function(){var m=new Map,f=function(e){m.set(e.target,e.target.value)};addEventListener("input",f,true);window.earlyInput={fields:m,stop:function(){removeEventListener("input",f,true)}}})()`;
