"use client";

import { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import "katex/contrib/mhchem";

type Segment =
  | { type: "text"; content: string }
  | { type: "inline" | "block"; content: string };

function tokenizeMath(input: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /(\$\$[\s\S]+?\$\$|\$(?!\$)(?:\\.|[^$\\])+\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: "text",
        content: input.slice(lastIndex, match.index),
      });
    }
    const token = match[0];
    if (token.startsWith("$$") && token.endsWith("$$")) {
      segments.push({
        type: "block",
        content: token.slice(2, -2).trim(),
      });
    } else {
      segments.push({
        type: "inline",
        content: token.slice(1, -1).trim(),
      });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: "text",
      content: input.slice(lastIndex),
    });
  }

  return segments;
}

export default function MathText({
  text,
  className = "",
}: {
  text: string | null | undefined;
  className?: string;
}) {
  const rendered = useMemo(() => {
    const raw = String(text ?? "");
    if (!raw) return [];
    return tokenizeMath(raw).map((seg, idx) => {
      if (seg.type === "text") {
        return { key: idx, type: "text" as const, content: seg.content };
      }
      const html = katex.renderToString(seg.content, {
        displayMode: seg.type === "block",
        throwOnError: false,
        trust: false,
        strict: false,
      });
      return { key: idx, type: seg.type, html };
    });
  }, [text]);

  return (
    <span className={className}>
      {rendered.map((item) => {
        if (item.type === "text") {
          return (
            <span key={item.key} className="whitespace-pre-wrap">
              {item.content}
            </span>
          );
        }
        if (item.type === "block") {
          return (
            <span
              key={item.key}
              dir="ltr"
              className="my-2 block overflow-x-auto text-center"
              dangerouslySetInnerHTML={{ __html: item.html }}
            />
          );
        }
        return (
          <span
            key={item.key}
            dir="ltr"
            className="mx-0.5 inline-block align-middle"
            dangerouslySetInnerHTML={{ __html: item.html }}
          />
        );
      })}
    </span>
  );
}
