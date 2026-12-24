import { Toggle } from "@base-ui/react/toggle";
import { IconPlus } from "@tabler/icons-react";
import { Activity, useState } from "react";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { useTags } from "../data/hooks";
import { normalize } from "../domain/text";
import { TagDot } from "./tag-mark";

const chip =
  "inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-pressed:border-foreground data-pressed:bg-muted data-pressed:font-medium";

/** Rótulos à vista, um toque para ligar ou desligar. `newTags` são nomes criados aqui, que só nascem ao salvar. */
export function TagPicker({
  legend,
  hint,
  tagIds,
  onChange,
  newTags,
  onNewTags,
}: {
  legend: string;
  hint?: string;
  tagIds: readonly string[];
  onChange: (ids: string[]) => void;
  newTags?: readonly string[];
  onNewTags?: (names: string[]) => void;
}) {
  const tags = useTags();
  const [name, setName] = useState("");
  const add = () => {
    const wanted = name.trim();
    if (!wanted) return;
    const found = tags.find((tag) => normalize(tag.name) === normalize(wanted));
    if (found) {
      if (!tagIds.includes(found.id)) onChange([...tagIds, found.id]);
    } else if (!newTags?.some((item) => normalize(item) === normalize(wanted)))
      onNewTags?.([...(newTags ?? []), wanted]);
    setName("");
  };
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <Toggle
            key={tag.id}
            pressed={tagIds.includes(tag.id)}
            onPressedChange={(pressed) =>
              onChange(pressed ? [...tagIds, tag.id] : tagIds.filter((id) => id !== tag.id))
            }
            className={chip}>
            <TagDot color={tag.color} />
            {tag.name}
          </Toggle>
        ))}
        {newTags?.map((item) => (
          <Toggle
            key={item}
            pressed
            onPressedChange={() => onNewTags?.(newTags.filter((other) => other !== item))}
            className={chip}>
            {item}
          </Toggle>
        ))}
      </div>
      <Activity mode={onNewTags ? "visible" : "hidden"}>
        <div className="flex gap-2">
          <Input
            aria-label="Nome de um rótulo novo"
            placeholder="Rótulo novo"
            value={name}
            maxLength={40}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              add();
            }}
            className="h-10 max-w-48"
          />
          <Button type="button" variant="outline" onClick={add} disabled={!name.trim()}>
            <IconPlus aria-hidden />
            Criar
          </Button>
        </div>
      </Activity>
      <p className="text-sm text-muted-foreground empty:hidden">{hint}</p>
    </fieldset>
  );
}
