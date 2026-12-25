import type { OptionValues, Sample } from "../../core/contract";

const left = "id,name\n1,Ada\n2,Ben\n3,Cy";
const right = "id,total\n1,10\n1,11\n4,40";
const gives = (name: string, options: OptionValues, expect: string): Sample => ({ name, inputs: { left, right }, options, expect });

const samples: Sample[] = [
  gives("inner", { type: "inner" }, "id,name,total\n1,Ada,10\n1,Ada,11"),
  gives("left", {}, "id,name,total\n1,Ada,10\n1,Ada,11\n2,Ben,\n3,Cy,"),
  gives("right", { type: "right" }, "id,name,total\n1,Ada,10\n1,Ada,11\n4,,40"),
  gives("full", { type: "full" }, "id,name,total\n1,Ada,10\n1,Ada,11\n2,Ben,\n3,Cy,\n4,,40"),
  gives("unmatched", { type: "unmatched" }, "only in,id,name,total\nfirst,2,Ben,\nfirst,3,Cy,\nsecond,4,,40"),
  {
    name: "maps keys and ignores capitals",
    inputs: { left: "code,name\nAB,x\n,y", right: "ref,name\nab,z\n,w" },
    options: { keys: "code=ref", anyCase: true, type: "inner" },
    expect: "code,name,name (2)\nAB,x,z",
  },
  { name: "no shared column", inputs: { left: "a\n1", right: "b\n1" }, error: "invalid_input" },
  { name: "unknown column", inputs: { left, right }, options: { keys: "nope" }, error: "invalid_input" },
  { name: "empty second table", inputs: { left, right: "" }, error: "invalid_input" },
];
export default samples;
