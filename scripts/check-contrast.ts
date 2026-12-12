const LIGHT = {
  paper: "#F2F4F9",
  sheet: "#FFFFFF",
  ink: "#151B33",
  "ink-2": "#4B5472",
  biro: "#2A3DD1",
  "biro-ink": "#FFFFFF",
  marker: "#FFE14D",
  "marker-ink": "#151B33",
  stamp: "#C62F2A",
  "stamp-ink": "#FFFFFF",
  approved: "#17795A",
};

const DARK = {
  paper: "#0E1424",
  sheet: "#171F37",
  ink: "#E9ECF8",
  "ink-2": "#A5AECB",
  biro: "#8C9BFF",
  "biro-ink": "#0E1424",
  marker: "#FFE14D",
  "marker-ink": "#151B33",
  stamp: "#FF7A72",
  "stamp-ink": "#0E1424",
  approved: "#4FD1A1",
};

function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) =>
      c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function checkTheme(name: string, palette: typeof LIGHT): boolean {
  let ok = true;
  const pairs: [string, string, string, string][] = [
    ["ink", palette.ink, "paper", palette.paper],
    ["ink-2", palette["ink-2"], "paper", palette.paper],
    ["biro", palette.biro, "paper", palette.paper],
    ["stamp", palette.stamp, "paper", palette.paper],
    ["approved", palette.approved, "paper", palette.paper],
    ["ink", palette.ink, "sheet", palette.sheet],
    ["ink-2", palette["ink-2"], "sheet", palette.sheet],
    ["biro", palette.biro, "sheet", palette.sheet],
    ["stamp", palette.stamp, "sheet", palette.sheet],
    ["approved", palette.approved, "sheet", palette.sheet],
    ["biro-ink", palette["biro-ink"], "biro", palette.biro],
    ["stamp-ink", palette["stamp-ink"], "stamp", palette.stamp],
    ["marker-ink", palette["marker-ink"], "marker", palette.marker],
  ];

  console.log(`\n=== ${name} ===`);
  for (const [fgName, fg, bgName, bg] of pairs) {
    const ratio = contrastRatio(fg, bg);
    const pass = ratio >= 4.5;
    if (!pass) ok = false;
    console.log(
      `  ${pass ? "PASS" : "FAIL"} ${fgName.padEnd(10)} on ${bgName.padEnd(7)}: ${ratio.toFixed(2)}:1`
    );
  }
  return ok;
}

const okLight = checkTheme("LIGHT MODE", LIGHT);
const okDark = checkTheme("DARK MODE", DARK);

if (!okLight || !okDark) {
  console.error("\nCó cặp màu không đạt chuẩn WCAG AA (4.5:1)!");
  process.exit(1);
}
console.log("\n[OK] Toàn bộ cặp màu Light & Dark đều đạt WCAG AA (>= 4.5:1).");
