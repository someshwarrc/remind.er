export type ColumnType = 'text' | 'number' | 'date' | 'yesno' | 'choice';

export type ColumnDef = {
  id: string;
  name: string;
  type: ColumnType;
  required: boolean;
  options: string[] | null;
  position: number;
};

/** A visible list with its columns sorted by position. */
export type ListDef = { id: string; name: string; titleLabel: string; columns: ColumnDef[] };

export type CellValue = string | number | boolean;

/** Typed values keyed by column id. A missing key means "empty". */
export type ItemValues = Record<string, CellValue>;

export type Item = { id: string; listId: string; title: string; values: ItemValues };

/** Raw strings keyed by column id, as typed in a form or read from a CSV. A Yes/No checkbox sends 'true'/'false'. */
export type ItemInput = { title: string; raw: Record<string, string> };

/** `column` is the display name the owner sees. */
export type FieldError = { column: string; message: string };

export type Result<T> = { ok: true; value: T } | { ok: false; errors: FieldError[] };

/** Items per page on the Lists page. */
export const PAGE_SIZE = 50;
