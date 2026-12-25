import { cn } from "cn";

/** Tabela de números: a primeira coluna nomeia a linha, as outras alinham à direita. */
function Table({
  head,
  rows,
  className,
}: {
  head: readonly string[];
  rows: readonly (readonly [name: string, ...values: string[]])[];
  className?: string;
}) {
  return (
    <table data-slot="table" className={cn("w-full text-sm valores", className)}>
      <thead>
        <tr className="text-muted-foreground">
          {head.map((name) => (
            <th key={name} scope="col" className="py-1.5 text-right font-normal first:text-left">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, ...values]) => (
          <tr key={name} className="border-t">
            <th scope="row" className="py-1.5 text-left font-normal">
              {name}
            </th>
            {values.map((value, index) => (
              <td key={head[index + 1]} className="text-right">
                {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export { Table };
