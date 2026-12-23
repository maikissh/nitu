import { Injectable, signal } from '@angular/core';

export type LeftView = 'terminal' | 'chat';
export type WebglStatus =
  | 'activo'
  | 'apagado'
  | 'fallo: no disponible'
  | 'fallo: se perdió el contexto';
export type ClaudeStatus = 'Trabajando' | 'Esperando' | 'Terminado' | 'Cerrado';

/** Estado que comparten la barra y los paneles. */
@Injectable({ providedIn: 'root' })
export class PrototypeState {
  /** Carpeta de trabajo. Vacía mientras no se escriba ninguna. */
  readonly workdir = signal('');
  readonly leftView = signal<LeftView>('terminal');
  /** Lo pedido con la casilla. */
  readonly webgl = signal(true);
  /** Lo que está pasando de verdad en la terminal. */
  readonly webglStatus = signal<WebglStatus>('apagado');
  readonly claudeStatus = signal<ClaudeStatus>('Cerrado');
  /** Las medidas tomadas, la más reciente primero. */
  readonly metrics = signal<readonly string[]>([]);
  /** Hay una medida en marcha. */
  readonly measuring = signal(false);
}
