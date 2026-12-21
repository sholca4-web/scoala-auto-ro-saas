import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableRow,
  TableCell,
  PageBreak,
  WidthType,
  HeightRule,
} from "docx";
import type { Part } from "./paper";
export async function wordFile(pages: Part[][]) {
  const children: (Paragraph | Table)[] = [];
  pages.forEach((parts, i) => {
    if (i) children.push(new Paragraph({ children: [new PageBreak()] }));
    for (const part of parts)
      children.push(
        typeof part === "string"
          ? new Paragraph(part)
          : new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: part.map(
                (row) =>
                  new TableRow({
                    height: { value: 400, rule: HeightRule.ATLEAST },
                    children: row.map(
                      (text) =>
                        new TableCell({ children: [new Paragraph(text)] }),
                    ),
                  }),
              ),
            }),
      );
  });
  return Packer.toBlob(new Document({ sections: [{ children }] }));
}
