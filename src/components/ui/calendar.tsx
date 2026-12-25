import { Popover } from "@base-ui/react/popover";
import { IconCalendar, IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { cn } from "cn";
import { useRef, useState } from "react";

import { addDays, addMonths, formatDay, formatMonth, fromDay, monthOf, monthRange } from "../../domain/dates";
import { Button } from "./button";

const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/** O calendário de um campo de data. Setas andam pelos dias, e o mês acompanha. */
function CalendarButton({ value, today, onPick }: { value: string; today: string; onPick: (day: string) => void }) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(value || today);
  const grid = useRef<HTMLFieldSetElement>(null);
  const month = monthOf(cursor);
  const { start, end } = monthRange(month);
  const days = Array.from({ length: Number(end.slice(8)) }, (_, index) => addDays(start, index));
  const toMonth = (amount: number) => setCursor(`${addMonths(month, amount)}-01`);
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setCursor(value || today);
        setOpen(next);
      }}>
      <Popover.Trigger render={<Button type="button" variant="ghost" size="icon" aria-label="Abrir o calendário" />}>
        <IconCalendar aria-hidden className="size-5" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="end" className="z-50">
          <Popover.Popup
            aria-label="Escolher o dia"
            initialFocus={() => grid.current?.querySelector<HTMLElement>("[tabindex='0']")}
            className="w-80 max-w-[calc(100vw-2rem)] origin-(--transform-origin) rounded-lg border bg-popover p-3 text-popover-foreground shadow-lg transition-[scale,opacity] duration-150 ease-(--suave) outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <div className="flex items-center justify-between">
              <Button type="button" variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => toMonth(-1)}>
                <IconChevronLeft aria-hidden className="size-5" />
              </Button>
              <p aria-live="polite" className="titulo">
                {formatMonth(month)}
              </p>
              <Button type="button" variant="ghost" size="icon" aria-label="Mês seguinte" onClick={() => toMonth(1)}>
                <IconChevronRight aria-hidden className="size-5" />
              </Button>
            </div>
            <div aria-hidden className="mt-2 grid grid-cols-7 text-center text-xs text-muted-foreground">
              {WEEK.map((name, index) => (
                // Os dias da semana não mudam de lugar.
                // oxlint-disable-next-line react/no-array-index-key
                <span key={index} className="py-1">
                  {name}
                </span>
              ))}
            </div>
            {/* As setas chegam aqui a partir do dia com foco. */}
            {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
            <fieldset
              ref={grid}
              aria-label={formatMonth(month)}
              className="grid min-w-0 grid-cols-7"
              onKeyDown={(event) => {
                const step = STEPS[event.key];
                if (!step) return;
                event.preventDefault();
                const next = addDays(cursor, step);
                setCursor(next);
                requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus());
              }}>
              {days.map((day, index) => (
                <Button
                  key={day}
                  type="button"
                  variant="ghost"
                  size="inline"
                  data-day={day}
                  tabIndex={day === cursor ? 0 : -1}
                  aria-label={formatDay(day, today)}
                  aria-pressed={day === value}
                  style={index === 0 ? { gridColumnStart: fromDay(day).getDay() + 1 } : undefined}
                  onClick={() => {
                    onPick(day);
                    setOpen(false);
                  }}
                  className={cn(
                    "h-11 text-sm valores aria-pressed:bg-primary aria-pressed:text-primary-foreground",
                    day === today && "font-semibold text-primary underline underline-offset-4"
                  )}>
                  {Number(day.slice(8))}
                </Button>
              ))}
            </fieldset>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export { CalendarButton };
