import React from 'react';

const PY_KEYWORDS = new Set([
  'def',
  'class',
  'import',
  'from',
  'as',
  'return',
  'if',
  'elif',
  'else',
  'for',
  'while',
  'in',
  'try',
  'except',
  'finally',
  'with',
  'raise',
  'assert',
  'continue',
  'break',
  'pass',
  'lambda',
  'and',
  'or',
  'not',
  'is',
  'None',
  'True',
  'False',
  'async',
  'await',
]);

const PY_BUILTINS = new Set([
  'eval',
  'exec',
  'set',
  'list',
  'dict',
  'str',
  'int',
  'float',
  'bool',
  'len',
  'min',
  'max',
  'callable',
  'print',
  'ValueError',
  'KeyError',
]);

function highlightLine(line: string): React.ReactNode[] {
  const commentIdx = line.indexOf('#');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens = codePart.split(/("[^"]*"|'[^']*'|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b)/g);

  const nodes: React.ReactNode[] = tokens.map((tok, i) => {
    if (!tok) return null;
    if ((tok.startsWith('"') && tok.endsWith('"')) || (tok.startsWith("'") && tok.endsWith("'"))) {
      return (
        <span key={i} className="text-amber-300">
          {tok}
        </span>
      );
    }
    if (PY_KEYWORDS.has(tok)) {
      return (
        <span key={i} className="text-teal-300 font-medium">
          {tok}
        </span>
      );
    }
    if (PY_BUILTINS.has(tok)) {
      return (
        <span key={i} className="text-cyan-300">
          {tok}
        </span>
      );
    }
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      return (
        <span key={i} className="text-purple-300">
          {tok}
        </span>
      );
    }
    return (
      <span key={i} className="text-slate-200">
        {tok}
      </span>
    );
  });

  if (commentPart) {
    nodes.push(
      <span key="comment" className="text-slate-500 italic">
        {commentPart}
      </span>
    );
  }

  return nodes;
}

export const PythonCodeBlock: React.FC<{
  code: string;
  showLineNumbers?: boolean;
  className?: string;
}> = ({ code, showLineNumbers = true, className = '' }) => {
  const lines = code.replace(/\n$/, '').split('\n');

  return (
    <div
      className={`overflow-x-auto rounded-lg border border-slate-800 bg-[#050811] p-3 font-mono text-xs leading-relaxed ${className}`}
    >
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((line, idx) => (
            <tr key={idx} className="hover:bg-slate-900/40">
              {showLineNumbers && (
                <td className="select-none pr-3 text-right text-[10px] text-slate-600 w-7 align-top">
                  {idx + 1}
                </td>
              )}
              <td className="whitespace-pre">{highlightLine(line)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
