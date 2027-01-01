import { systemFor } from '../../../data/values/system/system';

const mac = systemFor(navigator.userAgent) === 'macos';

export const terminals = {
  linkHint: (url: string) => `${mac ? '⌘' : 'Ctrl +'} clic para abrir ${url}`,
  openFailed: (reason: string) => `No se ha podido abrir la terminal. ${reason}`,
  agentOpenFailed: (name: string, reason: string) => `No se ha podido abrir ${name}. ${reason}`,
  newTab: {
    powerShell: 'PowerShell',
    commandPrompt: 'CMD',
    actions: 'Acciones',
    markdownFile: 'Nuevo archivo Markdown',
    agentSettings: 'Ajustes de agentes',
    untitled: (number: number) => (number === 1 ? 'sin-titulo.md' : `sin-titulo-${number}.md`),
  },
  quickCommands: {
    title: 'Comandos rápidos',
    failed: 'No se ha podido hacer',
    edit: 'Editar',
    remove: 'Borrar',
    duplicateNamed: (name: string) => `Duplicar ${name}`,
    editNamed: (name: string) => `Editar ${name}`,
    removeNamed: (name: string) => `Borrar ${name}`,
    add: 'Agregar comando…',
    copy: (label: string) => `${label} (copia)`,
    addTitle: 'Agregar comando rápido',
    editTitle: 'Editar comando rápido',
    help: 'La barra de pestañas siempre ejecuta este comando en una terminal nueva.',
    label: 'Etiqueta',
    labelExample: 'Iniciar el servidor de desarrollo',
    command: 'Comando',
    addEnter: 'Agregar Enter',
    runAtOnce: 'Ejecutar de inmediato',
    allProjects: 'Todos los proyectos',
    scope: 'Proyectos en los que sale',
    onlyIn: (project: string) => `Solo ${project}`,
    notSaved: 'No se ha podido guardar.',
  },
  usage: {
    title: 'Uso',
    used: 'Usado',
    remaining: 'Restante',
    summary: 'Claude, 5 horas:',
    fiveHours: '5 horas',
    week: 'Semana',
    restarted: 'Reiniciado',
    restartsIn: (time: string) => `Se reinicia en ${time}`,
    empty: 'Aparece cuando Claude responde en Nitu.',
    modes: 'Mostrar',
    justNow: 'Dato de ahora mismo',
    ago: (time: string) => `Dato de hace ${time}`,
  },
  status: { working: 'Trabajando', failed: 'Ha fallado' },
  sending: {
    theAgent: 'El agente',
    noAgent: 'No hay ningún agente abierto en este proyecto.',
    question: (name: string) =>
      `${name} tiene una pregunta o un permiso abierto y no se ha pegado nada. Respóndele y vuelve a enviar.`,
    notShown: (name: string) => `No se ha podido mostrar la pestaña de ${name} y no se ha pegado nada.`,
    closed: (name: string) => `${name} se ha cerrado y no se ha pegado nada.`,
    notReady: (name: string) =>
      `${name} no está listo y no se ha pegado nada. Vuelve a enviarlo cuando arranque.`,
    gone: (name: string) => `${name} ya no está abierto y no se ha pegado el texto.`,
    stillAsking: (name: string) =>
      `${name} tiene una pregunta o un permiso abierto y no se ha pegado el texto.`,
    stillNotReady: (name: string) => `${name} no está listo y no se ha pegado el texto.`,
    notCopied: 'No se ha podido copiar el texto.',
  },
  message: {
    removedLines: (count: number, range: string) =>
      `${count === 1 ? 'línea borrada' : 'líneas borradas'} ${range}`,
  },
};
