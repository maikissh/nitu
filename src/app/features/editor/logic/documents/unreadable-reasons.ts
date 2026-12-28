import { UnreadableReason } from '../../../../data/models';

const REASONS: Record<UnreadableReason | 'failed', string> = {
  notText: 'No es un archivo de texto.',
  notUtf8: 'Su texto no está en UTF-8.',
  tooLarge: 'Pasa de 10 MB.',
  missing: 'El archivo ya no existe.',
  denied: 'No hay permiso para leerlo.',
  failed: 'No se ha podido leer.',
};

export function formatUnreadableReason(reason: UnreadableReason | 'failed'): string {
  return REASONS[reason];
}
