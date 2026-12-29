"use client";
import { Download } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { Button } from "@/visual/components/controls";
import { durationOf, spectrogram, type Sound } from "@/visual/lib/media/dsp";
import { downloadFile } from "@/visual/lib/output";
import type { ViewProps } from ".";
import { choice, range, useSettings, type Picked } from "./media/kit";
import { canvasBlob, clock, stem } from "./media/media";
import { OneSound } from "./media/open-sound";

const WIDTH = 1000;
const HEIGHT = 480;
const LEFT = 60;
const BOTTOM = 26;
const MAPS: Record<string, number[][]> = {
  heat: [
    [0, 0, 4],
    [59, 15, 112],
    [140, 41, 129],
    [222, 73, 104],
    [254, 159, 109],
    [252, 253, 191],
  ],
  green: [
    [68, 1, 84],
    [59, 82, 139],
    [33, 145, 140],
    [94, 201, 98],
    [253, 231, 37],
  ],
  grey: [
    [255, 255, 255],
    [0, 0, 0],
  ],
};
const color = (map: number[][], at: number) => {
  const x = at * (map.length - 1);
  const i = Math.min(map.length - 2, Math.floor(x));
  return map[i].map((v, c) => v + (map[i + 1][c] - v) * (x - i));
};

function Picture({ sound, file }: { sound: Sound; file: Picked }) {
  const [settings, panel] = useSettings([
    choice("size", "Detail", [
      ["2048", "Balanced"],
      ["512", "Sharp in time"],
      ["8192", "Sharp in pitch"],
    ]),
    choice("scale", "Frequency scale", [
      ["log", "Logarithmic"],
      ["linear", "Linear"],
    ]),
    range("floor", "Quietest level shown", -140, -40, -100, "dB"),
    range("ceil", "Loudest level shown", -40, 0, 0, "dB"),
    choice("map", "Colors", [
      ["heat", "Heat"],
      ["green", "Viridis"],
      ["grey", "Grey"],
    ]),
  ]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const columns = WIDTH - LEFT;
  const data = useMemo(() => spectrogram(sound, Number(settings.size), columns), [sound, settings.size, columns]);
  useEffect(() => {
    const context = canvas.current!.getContext("2d")!;
    const rows = HEIGHT - BOTTOM;
    const top = sound.rate / 2;
    const bins = data[0].length;
    const log = settings.scale === "log";
    const frequency = (share: number) => (log ? 20 * (top / 20) ** share : top * share);
    const image = context.createImageData(columns, rows);
    const floor = Number(settings.floor);
    const span = Math.max(1, Number(settings.ceil) - floor);
    for (let y = 0; y < rows; y++) {
      // Every bin that falls in a row counts, so that no peak is lost.
      const low = Math.min(bins - 1, Math.floor((frequency((rows - y - 1) / rows) / top) * bins));
      const high = Math.min(bins, Math.max(low + 1, Math.ceil((frequency((rows - y) / rows) / top) * bins)));
      for (let x = 0; x < columns; x++) {
        let level = -Infinity;
        for (let bin = low; bin < high; bin++) level = Math.max(level, data[x][bin]);
        const [r, g, b] = color(MAPS[String(settings.map)], Math.min(1, Math.max(0, (level - floor) / span)));
        image.data.set([r, g, b, 255], (y * columns + x) * 4);
      }
    }
    context.fillStyle = "#fff";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.putImageData(image, LEFT, 0);
    context.fillStyle = "#111";
    context.font = "12px sans-serif";
    context.textBaseline = "middle";
    context.textAlign = "right";
    const marks = log ? [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 40000] : Array.from({ length: 9 }, (_, i) => Math.round((top * i) / 8));
    for (const hz of marks.filter((f) => f <= top)) {
      const share = log ? Math.log(hz / 20) / Math.log(top / 20) : hz / top;
      const y = Math.min(rows - 6, Math.max(6, rows * (1 - share)));
      context.fillText(hz >= 1000 ? `${Math.round(hz / 100) / 10} kHz` : `${hz} Hz`, LEFT - 8, y);
      context.fillRect(LEFT - 4, y, 4, 1);
    }
    context.textAlign = "center";
    for (let i = 0; i <= 8; i++) {
      const x = LEFT + (columns * i) / 8;
      context.fillText(clock((durationOf(sound) * i) / 8), Math.min(WIDTH - 22, Math.max(LEFT + 16, x)), HEIGHT - 11);
      context.fillRect(Math.min(WIDTH - 1, x), rows, 1, 4);
    }
  });
  return (
    <>
      <canvas
        ref={canvas}
        className="media-shot media-wide"
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={`Spectrogram of ${file.file.name}`}
      />
      {panel}
      <div className="row">
        <Button
          variant="default"
          icon={Download}
          onClick={async () => downloadFile({ name: `${stem(file.file.name)}-spectrogram.png`, blob: await canvasBlob(canvas.current!) })}
        >
          Download PNG
        </Button>
      </div>
    </>
  );
}

export default function SpectrogramView({ onBench }: ViewProps) {
  return (
    <OneSound slug="spectrogram" onBench={onBench}>
      {(sound, file) => <Picture sound={sound} file={file} />}
    </OneSound>
  );
}
