import React, { useEffect, useId, useState } from 'react';
import DOMPurify from 'dompurify';
import mermaid from 'mermaid';

interface MermaidDiagramProps {
  code: string;
  caption?: string;
  darkMode: boolean;
}

export const MermaidDiagram: React.FC<MermaidDiagramProps> = ({
  code,
  caption,
  darkMode,
}) => {
  const uniqueId = useId().replace(/:/g, '');
  const [svgHtml, setSvgHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);

    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: darkMode ? 'dark' : 'neutral',
      fontFamily: '"Segoe UI", system-ui, sans-serif',
    });

    mermaid
      .render(`mmd-${uniqueId}`, code)
      .then(({ svg }) => {
        if (!active) return;
        const clean = DOMPurify.sanitize(svg, {
          USE_PROFILES: { svg: true, svgFilters: true },
        });
        setSvgHtml(clean);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [code, darkMode, uniqueId]);

  return (
    <div className="sp-diagram-wrap">
      {failed || !svgHtml ? (
        <pre className="sp-diagram-fallback">{code}</pre>
      ) : (
        <div
          className="sp-mermaid-svg"
          dangerouslySetInnerHTML={{ __html: svgHtml }}
        />
      )}
      {caption && <div className="sp-diagram-cap">{caption}</div>}
    </div>
  );
};
