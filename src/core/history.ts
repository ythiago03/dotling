import type { CharacterDocument } from './document';

export interface Command {
  apply(doc: CharacterDocument): void;
  revert(doc: CharacterDocument): void;
}

export const HISTORY_LIMIT = 100;

export class History {
  private done: Command[] = [];
  private undone: Command[] = [];

  /** Registra um comando que já foi aplicado. */
  push(command: Command): void {
    this.done.push(command);
    if (this.done.length > HISTORY_LIMIT) this.done.shift();
    this.undone = [];
  }

  undo(doc: CharacterDocument): boolean {
    const command = this.done.pop();
    if (!command) return false;
    command.revert(doc);
    this.undone.push(command);
    return true;
  }

  redo(doc: CharacterDocument): boolean {
    const command = this.undone.pop();
    if (!command) return false;
    command.apply(doc);
    this.done.push(command);
    return true;
  }

  get canUndo() {
    return this.done.length > 0;
  }

  get canRedo() {
    return this.undone.length > 0;
  }
}
