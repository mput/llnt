export interface Annotation {
  comment: string;
  line: number;
  originalLine: number;
  context: string;
}

export interface ProcessResult {
  annotations: Annotation[];
  text: string;
}

interface CommentStyle {
  startRe: RegExp;
  contRe: RegExp;
}

const SINGLE_LINE_STYLES: CommentStyle[] = [
  { startRe: /^(\s*;+)\s*llnt\b(.*)$/,       contRe: /^(\s*;+)(.*)$/ },
  { startRe: /^(\s*\/\/)\s*llnt\b(.*)$/,      contRe: /^(\s*\/\/)(.*)$/ },
  { startRe: /^(\s*#)\s*llnt\b(.*)$/,         contRe: /^(\s*#)(.*)$/ },
  { startRe: /^(\s*--(?!-))\s*llnt\b(.*)$/,   contRe: /^(\s*--(?!-))(.*)$/ },
];

interface BlockStyle {
  openRe: RegExp;
  closeRe: RegExp;
  stripOpen: RegExp;
  stripClose: RegExp;
}

const BLOCK_STYLES: BlockStyle[] = [
  {
    openRe: /^\s*\/\*/,
    closeRe: /\*\//,
    stripOpen: /\/\*\s*/,
    stripClose: /\s*\*\//,
  },
  {
    openRe: /^\s*<!--/,
    closeRe: /-->/,
    stripOpen: /<!--\s*/,
    stripClose: /\s*-->/,
  },
];

function tryBlockComment(
  lines: string[],
  i: number
): { indices: Set<number>; instruction: string; nextCodeLine: number } | null {
  const line = lines[i];

  for (const style of BLOCK_STYLES) {
    if (!style.openRe.test(line)) continue;

    const indices = new Set<number>([i]);
    let blockText = line;
    let closed = style.closeRe.test(line);
    let j = i + 1;

    if (!closed) {
      while (j < lines.length) {
        blockText += "\n" + lines[j];
        indices.add(j);
        if (style.closeRe.test(lines[j])) {
          closed = true;
          j++;
          break;
        }
        j++;
      }
    } else {
      j = i + 1;
    }

    if (!closed || !/\bllnt\b/.test(blockText)) continue;

    let instruction = blockText
      .replace(style.stripOpen, "")
      .replace(style.stripClose, "")
      .replace(/\bllnt\b\s*/, "");

    instruction = instruction
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .join("\n");

    return { indices, instruction, nextCodeLine: j };
  }

  return null;
}

function trySingleLineComment(
  lines: string[],
  i: number
): { indices: Set<number>; instruction: string; nextCodeLine: number } | null {
  const line = lines[i];

  for (const style of SINGLE_LINE_STYLES) {
    const match = line.match(style.startRe);
    if (!match) continue;

    const indices = new Set<number>([i]);
    const parts: string[] = [match[2].trim()];

    let j = i + 1;
    while (j < lines.length) {
      const contMatch = lines[j].match(style.contRe);
      if (contMatch && !/\bllnt\b/.test(lines[j])) {
        parts.push(contMatch[2].trim());
        indices.add(j);
        j++;
      } else {
        break;
      }
    }

    const instruction = parts.join("\n").trim();
    return { indices, instruction, nextCodeLine: j };
  }

  return null;
}

export function processFile(input: string): ProcessResult {
  const lines = input.split("\n");
  // Remove trailing empty line from split if input ends with \n
  if (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }

  const allRemovedIndices = new Set<number>();
  const rawAnnotations: { instruction: string; nextCodeLine: number; context: string }[] = [];

  let i = 0;
  while (i < lines.length) {
    const blockResult = tryBlockComment(lines, i);
    if (blockResult) {
      for (const idx of blockResult.indices) allRemovedIndices.add(idx);
      rawAnnotations.push({
        instruction: blockResult.instruction,
        nextCodeLine: blockResult.nextCodeLine,
        context: blockResult.nextCodeLine < lines.length ? lines[blockResult.nextCodeLine] : "",
      });
      i = blockResult.nextCodeLine;
      continue;
    }

    const singleResult = trySingleLineComment(lines, i);
    if (singleResult) {
      for (const idx of singleResult.indices) allRemovedIndices.add(idx);
      rawAnnotations.push({
        instruction: singleResult.instruction,
        nextCodeLine: singleResult.nextCodeLine,
        context: singleResult.nextCodeLine < lines.length ? lines[singleResult.nextCodeLine] : "",
      });
      i = singleResult.nextCodeLine;
      continue;
    }

    i++;
  }

  // Build cleaned lines
  const cleanedLines = lines.filter((_, idx) => !allRemovedIndices.has(idx));
  const text =
    cleanedLines.length > 0 ? cleanedLines.join("\n") + "\n" : "";

  // Map original nextCodeLine to cleaned line numbers
  const annotations: Annotation[] = rawAnnotations.map((raw) => {
    // Count how many removed lines are before nextCodeLine
    let removedBefore = 0;
    for (const idx of allRemovedIndices) {
      if (idx < raw.nextCodeLine) removedBefore++;
    }
    const cleanedLine = raw.nextCodeLine - removedBefore + 1; // 1-based
    const originalLine = raw.nextCodeLine + 1; // 1-based
    return { comment: raw.instruction, line: cleanedLine, originalLine, context: raw.context };
  });

  return { annotations, text };
}

// CLI mode
if (import.meta.main) {
  const args = process.argv.slice(2);
  const dry = args.includes("--dry");
  const filePath = args.find((a) => a !== "--dry");

  if (!filePath) {
    console.error("Usage: bun run llnt.ts [--dry] <file-path>");
    process.exit(1);
  }

  const content = await Bun.file(filePath).text();
  const result = processFile(content);

  if (result.annotations.length === 0) {
    process.exit(0);
  }

  if (!dry) {
    await Bun.write(filePath, result.text);
  }

  // Print markdown output
  for (const ann of result.annotations) {
    const line = dry ? ann.originalLine : ann.line;
    console.log(`${filePath}:${line}`);
    if (ann.context) {
      console.log(`\`${ann.context.trimEnd()}...\``);
    }
    console.log(ann.comment);
    console.log();
    console.log();
  }
}
