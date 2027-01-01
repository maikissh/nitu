import { texts } from '../../../../../texts/texts';
import { Texts } from '../../../../../texts/es/es_index';

export class RelocateFailure {
  constructor(
    private readonly kind: keyof Texts['editor']['relocate'],
    private readonly name: string,
  ) {}

  toString(): string {
    return texts().editor.relocate[this.kind](this.name);
  }
}
