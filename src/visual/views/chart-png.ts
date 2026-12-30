import { downloadFile } from "@/visual/lib/output";
import { toast } from "@/visual/lib/ui";
import { HEIGHT, WIDTH } from "./chart-svg";

/** Draws the SVG on a canvas at twice its size. */
export function savePng(svg: string, name = "chart.png") {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const image = new Image();
  const failed = () => toast("This browser could not make a PNG. Download the SVG instead.");
  image.onload = () => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [WIDTH * 2, HEIGHT * 2];
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    canvas.toBlob((blob) => (blob ? downloadFile({ name, blob }) : failed()), "image/png");
  };
  image.onerror = () => {
    URL.revokeObjectURL(url);
    failed();
  };
  image.src = url;
}
