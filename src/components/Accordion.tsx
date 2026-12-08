import React, { useState } from 'react';

export interface AccordionItemData {
  id: string;
  title: React.ReactNode;
  content: React.ReactNode;
}

export interface AccordionProps {
  items?: AccordionItemData[];
  title?: React.ReactNode;
  children?: React.ReactNode;
  defaultOpen?: boolean;
  defaultOpenId?: string;
  allowMultiple?: boolean;
  className?: string;
}

export const Accordion: React.FC<AccordionProps> = ({
  items,
  title,
  children,
  defaultOpen = false,
  defaultOpenId,
  allowMultiple = false,
  className = '',
}) => {
  const [openSingle, setOpenSingle] = useState(defaultOpen);
  const [openIds, setOpenIds] = useState<string[]>(defaultOpenId ? [defaultOpenId] : []);

  if (title && children) {
    const singleId = 'accordion-single-panel';
    return (
      <div className={`rounded-card border border-border bg-card shadow-card overflow-hidden transition-all ${className}`}>
        <button
          type="button"
          aria-expanded={openSingle}
          aria-controls={singleId}
          onClick={() => setOpenSingle(!openSingle)}
          className="flex w-full items-center justify-between p-4 text-left font-bold text-strong hover:bg-surface/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="text-base font-bold">{title}</span>
          <svg
            className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
              openSingle ? 'rotate-180 text-primary' : ''
            }`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        {openSingle && (
          <div id={singleId} className="px-4 pb-4 pt-1 text-sm text-foreground/80 border-t border-border/40">
            {children}
          </div>
        )}
      </div>
    );
  }

  const effectiveItems = items || [];

  const toggleItem = (id: string) => {
    setOpenIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      return allowMultiple ? [...prev, id] : [id];
    });
  };

  return (
    <div className={`space-y-2.5 ${className}`}>
      {effectiveItems.map((item) => {
        const isOpen = openIds.includes(item.id);
        const headerId = `accordion-header-${item.id}`;
        const panelId = `accordion-panel-${item.id}`;

        return (
          <div key={item.id} className="rounded-xl border border-border bg-card overflow-hidden transition-all">
            <button
              id={headerId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => toggleItem(item.id)}
              className="flex w-full items-center justify-between p-4 text-left font-medium text-foreground hover:bg-surface/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="text-sm font-semibold">{item.title}</span>
              <svg
                className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                  isOpen ? 'rotate-180 text-primary' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {isOpen && (
              <div
                id={panelId}
                role="region"
                aria-labelledby={headerId}
                className="px-4 pb-4 pt-1 text-sm text-muted-foreground border-t border-border/40 leading-relaxed"
              >
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

