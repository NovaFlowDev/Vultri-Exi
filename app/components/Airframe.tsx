/* Illustrative side elevation only. No inferred defect location or aircraft type. */
import { useEffect, useRef } from "react";

export default function Airframe({ tail }: { tail: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) airframe(ref.current, tail);
  }, [tail]);
  return <canvas width={1024} height={332} ref={ref} aria-hidden="true" />;
}

function airframe(canvas: HTMLCanvasElement, tail: string) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const c = context;
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.clearRect(0, 0, 512, 166);
  const theme = getComputedStyle(canvas);
  const color = (name: string) => theme.getPropertyValue(name).trim();
  const stroke = color("--line");
  const thin = color("--sky");
  const accent = color("--orange");
  function trace(d: string, fill: string | null = null, color = stroke, width = 1) {
    const path = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(path);
  }
  function line(x: number, y: number, u: number, v: number, s = thin, w = 0.7) {
    trace("M" + x + " " + y + " L" + u + " " + v, null, s, w);
  }
  const metal = color("--steel");
  c.lineJoin = "round";
  c.lineCap = "round";
  c.setLineDash([4, 5]);
  line(4, 92, 505, 92);
  line(175, 20, 175, 156);
  line(29, 15, 29, 150);
  line(485, 70, 485, 148);
  c.setLineDash([]);
  for (const x of [29, 175, 485]) {
    line(x - 4, 92, x + 4, 92, accent);
    line(x, 88, x, 96, accent);
  }
  trace("M165 87 L109 37 L116 37 L250 83 Z", color("--ocean"), thin);
  trace("M40 83 L30 14 L47 14 L103 72 L125 83 Z", metal);
  trace("M47 76 L38 19 L47 19 L95 73 Z", null, thin, 0.8);
  trace("M37 55 L68 41 L74 48 L38 62Z", accent, accent);
  trace("M38 66 L78 49 L80 51 L39 70Z", accent, accent);
  trace(
    "M26 84 Q33 78 70 76 L111 71 Q138 68 161 68 L393 68 Q428 68 446 77 L460 86 Q472 89 482 97 Q491 106 476 109 Q457 114 415 114 L151 114 Q126 114 102 107 L31 89 Q24 88 26 84 Z",
    metal,
    stroke,
    1.5,
  );
  trace(
    "M28 85 L108 87 L430 87 M107 108 Q158 111 205 110 L444 110 Q466 110 480 106 M102 76 L422 76",
    null,
    thin,
    0.7,
  );
  for (const x of [104, 151, 190, 215, 274, 318, 357, 395, 429]) {
    trace("M" + x + " 71 q-5 18 0 39", null, thin, 0.55);
  }
  trace(
    "M435 78 L443 78 L456 86 L444 86 Z M431 78 L439 86 L425 86 L425 78 Z M421 78 L421 86 L414 86 L415 78 Z",
    color("--ocean"),
    stroke,
    0.85,
  );
  for (const x of [119, 224, 239, 393]) {
    const y = x === 224 || x === 239 ? 79 : 74;
    c.beginPath();
    c.roundRect(x, y, 10, 104 - y, 2.5);
    c.fillStyle = metal;
    c.fill();
    c.strokeStyle = stroke;
    c.lineWidth = 0.9;
    c.stroke();
    line(x + 3, y + 8, x + 7, y + 8, stroke, 1.3);
    line(x + 6, 96, x + 9, 96);
  }
  for (let x = 136; x < 391; x += 6)
    if (x < 220 || x > 251) {
      c.fillStyle = color("--faint");
      c.beginPath();
      c.roundRect(x, 82, 2.9, 4.4, 1);
      c.fill();
    }
  for (let x = 142; x < 389; x += 11) line(x, 105, x + 2, 105, thin, 0.7);
  trace("M57 89 L15 60 L27 60 L101 88 L96 91 Z", metal);
  trace("M26 63 L64 85 L82 87", null, thin);
  trace("M207 106 L103 120 L72 137 L75 140 L114 133 L258 108 L252 103 Z", metal);
  trace(
    "M208 106 L111 126 L76 137 M137 117 L146 127 M161 113 L177 122 M195 108 L204 117 M105 120 L111 129",
    null,
    thin,
    0.8,
  );
  trace("M213 105 L260 105 L291 123 L246 123 Z", metal);
  trace(
    "M238 122 Q257 112 287 114 L309 115 Q317 127 310 140 L270 140 Q252 139 235 132 L224 131 L224 125Z",
    metal,
    stroke,
    1.3,
  );
  trace(
    "M309 115 Q301 128 310 140 M287 115 Q280 132 288 140 M270 116 L270 138 M240 122 Q241 128 238 133 M226 128 L249 128 L268 124",
    null,
    thin,
    0.9,
  );
  line(29, 151, 485, 151, thin);
  for (let x = 29; x <= 485; x += 12) line(x, 151, x, (x - 29) % 60 ? 148 : 145, thin, 0.7);
  for (const x of [29, 485]) line(x - 3, 154, x + 3, 148, stroke);
  c.fillStyle = accent;
  c.font = "bold 9px monospace";
  c.fillText(tail.slice(0, 10), 324, 100);
}
