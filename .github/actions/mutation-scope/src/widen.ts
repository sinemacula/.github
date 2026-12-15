import { extname } from 'node:path';

import ts from 'typescript';

import type { LineRange } from './diff.ts';

/** Sorts ranges and merges those that overlap or touch. */
export function mergeRanges(ranges: readonly LineRange[]): LineRange[] {
    const merged: LineRange[] = [];

    for (const range of [...ranges].sort((left, right) => left.start - right.start)) {
        const last = merged.at(-1);

        if (last !== undefined && range.start <= last.end + 1) {
            merged[merged.length - 1] = { start: last.start, end: Math.max(last.end, range.end) };
        } else {
            merged.push(range);
        }
    }

    return merged;
}

// A widened range stops at these, since Stryker's mutants of them span unchanged lines.
const BOUNDARIES: readonly ((node: ts.Node) => boolean)[] = [
    ts.isSourceFile,
    ts.isStatement,
    ts.isBlock,
    ts.isClassElement,
    ts.isCaseBlock,
    ts.isCaseOrDefaultClause,
    ts.isCatchClause,
];

interface Walk {
    readonly file: ts.SourceFile;
    readonly changed: readonly LineRange[];
    readonly widened: LineRange[];
}

const lineOf = (file: ts.SourceFile, position: number): number => file.getLineAndCharacterOfPosition(position).line + 1;

const touches = (changed: readonly LineRange[], first: number, last: number): boolean =>
    changed.some(range => first <= range.end && last >= range.start);

// Stryker's mutant that gives a `for (;;)` a false condition replaces the whole loop.
function widenBareLoop({ file, changed, widened }: Walk, node: ts.Node): void {
    if (ts.isForStatement(node) && node.condition === undefined) {
        const start = lineOf(file, node.getStart(file));

        if (touches(changed, start, lineOf(file, node.statement.getStart(file)))) {
            widened.push({ start, end: lineOf(file, node.getEnd()) });
        }
    }
}

function visit(walk: Walk, node: ts.Node, outer: ts.Node | undefined): void {
    const { file, changed, widened } = walk;
    const boundary = BOUNDARIES.some(isBoundary => isBoundary(node));
    const root = node.kind === ts.SyntaxKind.SyntaxList ? outer : boundary ? undefined : (outer ?? node);
    const children = node.getChildren(file).filter(child => !ts.isJSDoc(child));

    widenBareLoop(walk, node);

    if (children.length > 0) {
        for (const child of children) {
            visit(walk, child, root);
        }

        return;
    }

    if (root !== undefined && touches(changed, lineOf(file, node.getStart(file)), lineOf(file, node.getEnd()))) {
        widened.push({ start: lineOf(file, root.getStart(file)), end: lineOf(file, root.getEnd()) });
    }
}

// The parse, if it has no syntax errors. A one-file program reports them without type checking or emitting.
function parse(source: string, path: string): ts.SourceFile | undefined {
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
    const options = { allowJs: true, noLib: true, noResolve: true, types: [] };
    const host = ts.createCompilerHost(options);
    host.getSourceFile = () => file;
    const program = ts.createProgram({ rootNames: [path], options, host });

    return program.getSyntacticDiagnostics(file).length === 0 ? file : undefined;
}

/**
 * Widens changed lines to the full lines of each expression a changed token
 * belongs to, and a changed `for (;;)` header to its loop. Undefined when the
 * script does not parse. The path's extension sets the language.
 */
export function widen(source: string, path: string, changed: readonly LineRange[]): LineRange[] | undefined {
    const file = parse(source, path);

    if (file === undefined) {
        return undefined;
    }

    const widened: LineRange[] = [];

    visit({ file, changed, widened }, file, undefined);

    return mergeRanges([...changed, ...widened]);
}

/**
 * Whether a line range can narrow the file. Stryker matches a range in a .vue
 * or .html file against each script's own lines, not the file's.
 */
export const isScript = (file: string): boolean =>
    ['.js', '.jsx', '.mjs', '.cjs', '.ts', '.mts', '.cts', '.tsx'].includes(extname(file).toLowerCase());
