// What the bar of the editor can do, and how each of the two editors is worked

export type Command = 'undo' | 'redo' | 'h1' | 'h2' | 'h3' | 'text' | 'bold' | 'italic' | 'strike' | 'code' | 'link' | 'bullets' | 'numbers' | 'tasks' | 'quote' | 'image' | 'table' | 'codeBlock' | 'maths' | 'diagram' | 'pageBreak' | 'divider';
export interface Editor {
  run(c: Command): void;
  /** Goes to a heading, by its place among them, or its line */
  goTo(index: number, line: number): void;
  find?(): void;
  /** Puts something in where the cursor is */
  put(text: string): void;
  /** Tells what was typed in the last moment */
  flush(): void;
  close(): void;
}
export interface Wants { text: string; change(text: string): void; /** Keeps a picture, and gives back its address */ picture(f: File): Promise<string | null> }
