import { IconPlus } from "@tabler/icons-react";
import { Activity, useState } from "react";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Toggle } from "../components/ui/toggle";
import { useTags } from "../data/hooks";
import { normalize } from "../domain/text";
import { TagDot } from "./tag-mark";

/** Rótulos à vista, um toque para ligar ou desligar. `newTags` são nomes criados aqui, que só nascem ao salvar. */
export function TagPicker({
  legend,
  hint,
  except,
  tagIds,
  onChange,
  newTags,
  onNewTags,
  suggestion,
}: {
  legend: string;
  hint?: string;
  /** Rótulos que não fazem sentido aqui. Um já escolhido continua à vista. */
  except?: ReadonlySet<string>;
  tagIds: readonly string[];
  onChange: (ids: string[]) => void;
  newTags: readonly string[];
  onNewTags: (names: string[]) => void;
  /** Um rótulo que ainda não existe e combina com o que a pessoa escreveu. */
  suggestion: string | null;
}) {
  const tags = useTags();
  const created = new Set(newTags.map(normalize));
  const [name, setName] = useState("");
  const offered = suggestion && !newTags.includes(suggestion) ? suggestion : null;
  const add = () => {
    const wanted = name.trim();
    if (!wanted) return;
    const found = tags.find((tag) => normalize(tag.name) === normalize(wanted));
    if (found) {
      if (!tagIds.includes(found.id)) onChange([...tagIds, found.id]);
    } else if (!newTags.some((item) => normalize(item) === normalize(wanted))) onNewTags([...newTags, wanted]);
    setName("");
  };
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {tags
          // Ao salvar, o rótulo novo já existe enquanto a caixa fecha; ele não aparece duas vezes.
          .filter(
            ({ id, name: tagName }) => (!except?.has(id) || tagIds.includes(id)) && !created.has(normalize(tagName))
          )
          .map((tag) => (
            <Toggle
              key={tag.id}
              pressed={tagIds.includes(tag.id)}
              onPressedChange={(pressed) =>
                onChange(pressed ? [...tagIds, tag.id] : tagIds.filter((id) => id !== tag.id))
              }>
              <TagDot color={tag.color} />
              {tag.name}
            </Toggle>
          ))}
        {newTags.map((item) => (
          <Toggle key={item} pressed onPressedChange={() => onNewTags(newTags.filter((other) => other !== item))}>
            {item}
          </Toggle>
        ))}
        <Activity mode={offered ? "visible" : "hidden"}>
          <Toggle pressed={false} onPressedChange={() => offered && onNewTags([...newTags, offered])}>
            <IconPlus aria-hidden className="size-4" />
            {offered}
          </Toggle>
        </Activity>
      </div>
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
          className="max-w-48 md:h-10"
        />
        <Button type="button" variant="outline" onClick={add} disabled={!name.trim()}>
          <IconPlus aria-hidden />
          Criar
        </Button>
      </div>
      <p className="text-sm text-muted-foreground empty:hidden">{hint}</p>
    </fieldset>
  );
}
