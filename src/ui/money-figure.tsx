import { cn } from "cn";
import { useEffect, useRef, useState } from "react";

import { formatMoney } from "../domain/money";
import { animateValue } from "./animate-value";

/** Um valor que caminha até o novo número, para a mudança ser vista. O texto lido por leitores de tela é sempre o final. */
export function MoneyFigure({ cents, className }: { cents: number; className?: string }) {
  const element = useRef<HTMLSpanElement>(null);
  const shown = useRef(cents);
  // O React escreve só o primeiro texto; dali em diante quem escreve é a animação.
  const [initial] = useState(() => formatMoney(cents));
  useEffect(() => {
    const from = shown.current;
    if (from === cents || !element.current) return;
    return animateValue(from, cents, {
      duration: 0.5,
      onUpdate: (value) => {
        shown.current = Math.round(value);
        if (element.current) element.current.textContent = formatMoney(shown.current);
      },
    });
  }, [cents]);
  return (
    <span className={cn("figura", className)}>
      <span className="sr-only">{formatMoney(cents)}</span>
      <span aria-hidden ref={element}>
        {initial}
      </span>
    </span>
  );
}
