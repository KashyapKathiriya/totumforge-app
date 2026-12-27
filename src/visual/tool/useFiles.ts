import { identify, sampleFiles, type EngineFile, type FilesInput, type ToolDeclaration } from "@/bridge";
import { toEntries, useSession, prepare } from "@/visual/lib/sessions";
import { toast } from "@/visual/lib/ui";
import { toErrorInfo } from "@/visual/lib/useRun";

/** The files open in a tool, and the ways to add and clear them. */
export function useFiles(tool: ToolDeclaration) {
  const [session, change] = useSession(tool.slug);
  const input = tool.inputs[0] as FilesInput;

  const add = async (files: EngineFile[]) => {
    try {
      const known = await identify(files);
      const accepted = known.filter((file) => input.accept.includes(file.type ?? ""));
      const refused = known.filter((file) => !accepted.includes(file));
      if (refused.length)
        toast(`${refused.length === 1 ? refused[0].name : `${refused.length} files`} cannot be used here. This tool takes ${input.hint}.`);
      if (accepted.length) change((current) => ({ files: [...current.files, ...toEntries(accepted)] }));
    } catch (error) {
      toast(toErrorInfo(error).message);
    }
  };
  const addSample = async () => {
    try {
      await add(await sampleFiles(tool.slug));
      const { sampleOptions } = tool;
      if (sampleOptions) prepare(tool.slug, { options: sampleOptions });
      if (sampleOptions?.password) toast(`The sample password is ${sampleOptions.password}`);
    } catch (error) {
      toast(toErrorInfo(error).message);
    }
  };
  const clear = () => {
    const { files } = session;
    change({ files: [] });
    toast("Files cleared", () => change((current) => ({ files: [...files, ...current.files] })));
  };
  return { session, change, input, add, addSample, clear };
}
