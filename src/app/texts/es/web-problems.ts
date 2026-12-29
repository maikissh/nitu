export const webProblems = {
  htmlTruncated: 'El archivo acaba antes de tiempo: falta cerrar unas comillas, una etiqueta, un comentario o una llave.',
  unclosedTag: ({ tag }: { tag: string }) => `Falta cerrar la etiqueta <${tag}>.`,
  repeatedAttribute: ({ attribute, tag }: { attribute: string; tag: string }) =>
    `El atributo «${attribute}» está repetido en <${tag}>.`,
  strayClosingTag: ({ tag }: { tag: string }) =>
    `Sobra «</${tag}>»: no cierra ninguna etiqueta abierta, o está mal anidada.`,
  strayClosingBrace: 'Sobra una «}»: no hay ningún bloque que cerrar. Para escribirla como texto, usa «&#125;».',
  missingTagEnd: ({ tag }: { tag: string }) => `Falta el «>» de la etiqueta <${tag}>.`,
  selfClosedTag: ({ tag }: { tag: string }) => `<${tag}> no se puede cerrar con «/>»: escribe «</${tag}>».`,
  voidEndTag: ({ tag }: { tag: string }) => `<${tag}> no lleva cierre: sobra «</${tag}>».`,
  unclosedBlock: ({ block }: { block: string }) => `Falta la «}» que cierra el bloque «@${block}».`,
  incompleteBlock: ({ block }: { block: string }) =>
    `El bloque «@${block}» está incompleto: le falta «{». Para escribir una «@», usa «&#64;».`,
  unclosedIcu: 'Hay una «{» sin cerrar. Para escribirla como texto, usa «&#123;».',
  badHtml: ({ detail }: { detail: string }) => `HTML mal escrito: ${detail}`,
  missingColon: ({ text }: { text: string }) => `Falta «:» en «${text}».`,
  unclosedComment: 'Falta cerrar el comentario con «*/».',
  unclosedQuote: 'Faltan las comillas de cierre.',
  missingSign: ({ sign }: { sign: string }) => `Falta «${sign}».`,
  straySign: ({ sign }: { sign: string }) => `Sobra «${sign}».`,
  unclosedSign: ({ sign, close }: { sign: string; close: string }) => `Falta cerrar «${sign}» con «${close}».`,
  unknownProperty: ({ property }: { property: string }) => `La propiedad «${property}» no existe.`,
  wrongValue: ({ value, property }: { value: string; property: string }) =>
    `El valor «${value}» no vale para «${property}».`,
  importNotFound: 'No se encuentra el archivo que se importa.',
  undefinedVariable: 'La variable no está definida.',
  undefinedMixin: 'El mixin no está definido.',
  undefinedFunction: 'La función no está definida.',
  sass: ({ detail }: { detail: string }) => `Sass: ${detail}`,
};
