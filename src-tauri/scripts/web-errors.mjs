import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.on('uncaughtException', (error) => {
  process.stderr.write(`${error.message ?? error}\n`);
  process.exit(1);
});

const LARGEST_FILE = 2 * 1024 * 1024;
const OPTIONAL_END = new Set(
  'li p td th tr option optgroup dt dd thead tbody tfoot colgroup caption rp rt html head body'.split(' '),
);
const CHECKED_AT_RULES = /^(-\w+-)?(media|supports|layer|container|keyframes|starting-style|scope|document|position-try)$/i;
const EXTRA_PROPERTIES = new Set(['speak', 'color-adjust', 'inset-area', 'composes']);
const EXTRA_VALUES = new Set(['display:grid-lanes', 'appearance:base', 'appearance:base-select', 'user-select:contain']);
const UNCHECKED_PROPERTIES = new Set(['margin-trim']);
const OLD_SYSTEM_COLORS = /^(threed|window|infotext|infobackground|buttonhighlight|buttonshadow|activeborder|activecaption|appworkspace|inactive)/i;
const UNDEFINED_NAME = /^Undefined (variable|mixin|function)/;

let packages = {};
let root = '';
const loadedPackages = new Map();
const overlays = new Map();

async function compiler() {
  return load('html', async (from) => import(pathToFileURL(from.resolve('@angular/compiler'))));
}

async function cssTree(language) {
  return load(`${language}:css-tree`, async () => requireFrom(language)('css-tree'));
}

function requireFrom(language) {
  return createRequire(join(packages[language], 'package.json'));
}

async function load(key, read) {
  if (!loadedPackages.has(key)) {
    loadedPackages.set(key, await read(requireFrom(key.split(':')[0])));
  }
  return loadedPackages.get(key);
}

function sassFor(file) {
  const own = above(dirname(file), (folder) => existsSync(join(folder, 'node_modules/sass/package.json')));
  for (const from of [own && createRequire(join(own, 'package.json')), requireFrom('scss')]) {
    if (from) {
      try {
        const sass = from('sass');
        if (typeof sass.compileString === 'function') {
          return sass;
        }
      } catch {}
    }
  }
  return null;
}

function above(folder, matches) {
  for (let current = folder; ; current = dirname(current)) {
    if (matches(current)) {
      return current;
    }
    if (current === root || dirname(current) === current) {
      return null;
    }
  }
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

function textOf(path) {
  const open = overlays.get(path);
  if (open !== undefined) {
    return open;
  }
  try {
    return statSync(path).size > LARGEST_FILE ? null : readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

function positions(text) {
  const starts = [0];
  for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) {
    starts.push(at + 1);
  }
  return (offset) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle] <= offset) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }
    return { line: low + 1, column: offset - starts[low] + 1 };
  };
}

function problem(path, start, end, message, severity = 'error') {
  return {
    path,
    line: start.line,
    column: start.column,
    endLine: end.line,
    endColumn: end.column,
    message,
    severity,
  };
}

const angularFolders = new Map();

function usesAngular(folder) {
  if (!angularFolders.has(folder)) {
    const found = above(folder, (current) => {
      const manifest = readJson(join(current, 'package.json'));
      return !!(manifest?.dependencies?.['@angular/core'] ?? manifest?.devDependencies?.['@angular/core']);
    });
    angularFolders.set(folder, !!found);
  }
  return angularFolders.get(folder);
}

async function checkHtml(path, text) {
  const { HtmlParser, getHtmlTagDefinition } = await compiler();
  const isTemplate = !/<!doctype|<html[\s>]/i.test(text) && usesAngular(dirname(path));
  const source = isTemplate
    ? text
    : text
        .replace(/(\s[^\s"'<>/=]+=)([^\s"'=<>`{]+)/g, (_, name, value) => name + value.replaceAll('/', '_'))
        .replace(/\/(\s+)>/g, ' $1>')
        .replace(/<\/?[A-Za-z][^\s/>]*/g, (name) => name.toLowerCase().replaceAll(':', '-'));
  const options = {
    tokenizeExpansionForms: isTemplate,
    tokenizeBlocks: isTemplate,
    tokenizeLet: isTemplate,
  };
  const { rootNodes, errors } = new HtmlParser().parse(source, path, options);
  const at = positions(text);
  const found = [];
  const report = (span, message) => {
    const start = span.start.offset;
    const end = Math.max(span.end?.offset ?? start, start + 1);
    found.push(problem(path, at(start), at(Math.min(end, text.length)), message));
  };

  const lexical = errors.find(({ msg }) => msg.startsWith('Unexpected character'));
  if (lexical) {
    report(
      lexical.span,
      'El archivo acaba antes de tiempo: falta cerrar unas comillas, una etiqueta, un comentario o una llave.',
    );
    return found;
  }

  const unfinished = new Set();
  for (const { msg } of errors) {
    const name = /^Opening tag "(.+)" not terminated/.exec(msg)?.[1];
    if (name) {
      unfinished.add(name);
    }
  }

  const unclosed = [];
  const closers = new Map();
  const visit = (node) => {
    let holds = false;
    for (const child of node.children ?? []) {
      holds = visit(child) || holds;
    }
    const isElement = node.attrs !== undefined && node.children !== undefined && node.startSourceSpan;
    if (isElement) {
      const written = nameAt(node.startSourceSpan.start.offset) ?? node.name;
      const local = written.toLowerCase();
      checkAttributes(node, written);
      if (
        !node.endSourceSpan &&
        !getHtmlTagDefinition(local).isVoid &&
        !OPTIONAL_END.has(local) &&
        !unfinished.has(local.replaceAll(':', '-'))
      ) {
        unclosed.push({ span: node.startSourceSpan, message: `Falta cerrar la etiqueta <${written}>.` });
        holds = true;
      }
    }
    if (holds && node.endSourceSpan) {
      closers.set(node.endSourceSpan.start.offset, true);
    }
    return holds;
  };

  function nameAt(offset) {
    return /^<\/?([^\s/>]+)/.exec(text.slice(offset, offset + 100))?.[1];
  }

  function checkAttributes(node, tag) {
    const seen = new Set();
    for (const attribute of node.attrs) {
      const name = isTemplate ? attribute.name : attribute.name.toLowerCase();
      if (name.startsWith('(') || name.startsWith('@') || name.startsWith('{')) {
        continue;
      }
      if (seen.has(name)) {
        report(attribute.keySpan ?? attribute.sourceSpan, `El atributo «${attribute.name}» está repetido en <${tag}>.`);
      }
      seen.add(name);
    }
  }

  rootNodes.forEach(visit);
  for (const { span, message } of unclosed) {
    report(span, message);
  }

  const selfClosed = new Set();
  for (const { msg, span } of errors) {
    const offset = span.start.offset;
    let match;
    if ((match = /^Unexpected closing tag "(.+?)"/.exec(msg))) {
      const name = match[1].replace(/^:\w+:/, '');
      if (!closers.has(offset) && !unfinished.has(name) && !selfClosed.has(name)) {
        report(span, `Sobra «</${nameAt(offset) ?? name}>»: no cierra ninguna etiqueta abierta, o está mal anidada.`);
      }
    } else if (msg.startsWith('Unexpected closing block')) {
      if (!closers.has(offset) && !unclosed.length) {
        report(span, 'Sobra una «}»: no hay ningún bloque que cerrar. Para escribirla como texto, usa «&#125;».');
      }
    } else if ((match = /^Opening tag "(.+)" not terminated/.exec(msg))) {
      report(span, `Falta el «>» de la etiqueta <${match[1]}>.`);
    } else if ((match = /self closed "(.+)"/.exec(msg))) {
      const rest = source.slice(offset, source.indexOf('>', offset) + 1);
      if (!/\sth:/.test(rest)) {
        report(span, `<${match[1]}> no se puede cerrar con «/>»: escribe «</${match[1]}>».`);
      }
      selfClosed.add(match[1]);
    } else if ((match = /^Void elements do not have end tags "(.+)"/.exec(msg))) {
      report(span, `<${match[1]}> no lleva cierre: sobra «</${match[1]}>».`);
    } else if ((match = /^Unclosed block "(.+)"/.exec(msg))) {
      report(span, `Falta la «}» que cierra el bloque «@${match[1]}».`);
    } else if ((match = /^Incomplete block "(.+?)"/.exec(msg))) {
      report(span, `El bloque «@${match[1]}» está incompleto: le falta «{». Para escribir una «@», usa «&#64;».`);
    } else if (msg.startsWith('Invalid ICU message')) {
      report(span, 'Hay una «{» sin cerrar. Para escribirla como texto, usa «&#123;».');
    } else if (!msg.startsWith('Unknown entity')) {
      report(span, `HTML mal escrito: ${msg}`);
    }
  }
  return found;
}

function structureProblems(csstree, path, text) {
  const types = csstree.tokenTypes;
  const at = positions(text);
  const found = [];
  const report = (start, end, message) => found.push(problem(path, at(start), at(end), message));
  const open = [];
  const closing = {
    [types.RightCurlyBracket]: '}',
    [types.RightParenthesis]: ')',
    [types.RightSquareBracket]: ']',
  };
  const opening = {
    [types.LeftCurlyBracket]: '}',
    [types.LeftParenthesis]: ')',
    [types.Function]: ')',
    [types.LeftSquareBracket]: ']',
  };
  let segment = null;
  const endSegment = () => {
    if (segment && !segment.colon && segment.isDeclaration && open.at(-1)?.close === '}') {
      report(segment.start, segment.end, `Falta «:» en «${text.slice(segment.start, segment.end)}».`);
    }
    segment = null;
  };
  csstree.tokenize(text, (type, start, end) => {
    if (type === types.WhiteSpace) {
      return;
    }
    if (type === types.Comment) {
      if (end - start < 4 || !text.slice(start, end).endsWith('*/')) {
        report(start, start + 2, 'Falta cerrar el comentario con «*/».');
      }
      return;
    }
    if (type === types.BadString || (type === types.String && (end - start < 2 || text[end - 1] !== text[start]))) {
      report(start, end, 'Faltan las comillas de cierre.');
    }
    if (type === types.LeftCurlyBracket) {
      segment = null;
    } else if (type === types.Semicolon || type === types.RightCurlyBracket) {
      endSegment();
    } else {
      segment ??= { start, end, colon: false, isDeclaration: type === types.Ident };
      segment.end = end;
      segment.colon ||= type === types.Colon;
    }
    if (opening[type]) {
      open.push({ close: opening[type], start, end });
    } else if (closing[type]) {
      const wanted = closing[type];
      if (open.at(-1)?.close === wanted) {
        open.pop();
      } else if (open.some(({ close }) => close === wanted)) {
        while (open.at(-1).close !== wanted) {
          const left = open.pop();
          report(left.start, left.end, `Falta «${left.close}».`);
        }
        open.pop();
      } else {
        report(start, end, `Sobra «${wanted}».`);
      }
    }
  });
  for (const { close, start, end } of open) {
    const sign = { '}': '{', ')': '(', ']': '[' }[close];
    report(start, end, `Falta cerrar «${sign}» con «${close}».`);
  }
  return found;
}

function declarationWarnings(csstree, css) {
  const ast = csstree.parse(css, { positions: true });
  const found = [];
  const skipped = new Set();
  csstree.walk(ast, {
    visit: 'Rule',
    enter(rule) {
      if (rule.prelude.loc && /^\s*:(export|import)/.test(css.slice(rule.prelude.loc.start.offset, rule.prelude.loc.end.offset))) {
        csstree.walk(rule.block, { visit: 'Declaration', enter: (node) => void skipped.add(node) });
      }
    },
  });
  csstree.walk(ast, {
    visit: 'Declaration',
    enter(node) {
      const { property } = node;
      if (skipped.has(node) || !/^[a-z][a-z-]*$/i.test(property) || !node.loc) {
        return;
      }
      if (this.atrule ? !CHECKED_AT_RULES.test(this.atrule.name) : !this.rule) {
        return;
      }
      const name = property.toLowerCase();
      const report = (message) => found.push({ start: node.loc.start, end: node.loc.end, message });
      if (!csstree.lexer.getProperty(name)) {
        if (!EXTRA_PROPERTIES.has(name)) {
          report(`La propiedad «${property}» no existe.`);
        }
        return;
      }
      const written = css.slice(node.value.loc?.start.offset ?? 0, node.value.loc?.end.offset ?? 0).trim();
      const wrong = () => report(`El valor «${written.length > 40 ? `${written.slice(0, 40)}…` : written}» no vale para «${property}».`);
      if (node.value.type === 'Raw') {
        if (/^[^:{}"'(]+\s[a-z-]+\s*:/i.test(written)) {
          wrong();
        }
        return;
      }
      let unsure = written.includes('\\') || UNCHECKED_PROPERTIES.has(name) || EXTRA_VALUES.has(`${name}:${written.toLowerCase()}`);
      let words = 0;
      csstree.walk(node.value, (part) => {
        words += part.type === 'Identifier' ? 1 : 0;
        unsure ||=
          part.type === 'Function' ||
          part.type === 'Parentheses' ||
          part.type === 'Raw' ||
          (part.type === 'Identifier' && (part.name.startsWith('-') || OLD_SYSTEM_COLORS.test(part.name)));
      });
      if (unsure || (name === 'text-decoration' && words > 2)) {
        return;
      }
      if (csstree.lexer.matchProperty(name, node.value).error?.name === 'SyntaxMatchError') {
        wrong();
      }
    },
  });
  return found;
}

async function checkCss(path, text) {
  const csstree = await cssTree('css');
  const at = positions(text);
  const warnings = declarationWarnings(csstree, text).map(({ start, end, message }) =>
    problem(path, at(start.offset), at(end.offset), message, 'warning'),
  );
  return [...structureProblems(csstree, path, text), ...warnings];
}

function includePaths(file) {
  const found = [];
  above(dirname(file), (folder) => {
    const workspace = readJson(join(folder, 'angular.json'));
    for (const project of Object.values(workspace?.projects ?? {})) {
      const options = (project.architect ?? project.targets)?.build?.options;
      const listed = options?.stylePreprocessorOptions;
      for (const path of [...(listed?.includePaths ?? []), ...(listed?.loadPaths ?? [])]) {
        found.push(resolve(folder, path));
      }
    }
    return false;
  });
  return found;
}

function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function stylesheetAt(path, fromImport) {
  const folder = dirname(path);
  const name = basename(path);
  const exists = (candidate) => overlays.has(candidate) || isFile(candidate);
  const first = (names) => {
    for (const each of fromImport ? [...names.map((n) => n.replace(/(\.\w+)$/, '.import$1')), ...names] : names) {
      const found = [join(folder, `_${each}`), join(folder, each)].find(exists);
      if (found) {
        return found;
      }
    }
    return null;
  };
  if (/\.(scss|sass|css)$/i.test(name)) {
    return first([name]);
  }
  const direct = first([`${name}.sass`, `${name}.scss`]) ?? first([`${name}.css`]);
  if (direct) {
    return direct;
  }
  const index = ['_index.scss', 'index.scss', '_index.sass', 'index.sass', '_index.css', 'index.css'];
  return index.map((each) => join(path, each)).find(exists) ?? null;
}

function exported(folder, subpath) {
  const manifest = readJson(join(folder, 'package.json'));
  const pick = (entry) => {
    if (typeof entry === 'string') {
      return entry;
    }
    if (Array.isArray(entry)) {
      return entry.map(pick).find(Boolean);
    }
    for (const condition of ['sass', 'style', 'default']) {
      const found = entry?.[condition] && pick(entry[condition]);
      if (found) {
        return found;
      }
    }
    return null;
  };
  const exports = manifest?.exports;
  const key = subpath ? `./${subpath}` : '.';
  if (exports) {
    const direct = typeof exports === 'string' || !Object.keys(exports)[0]?.startsWith('.') ? (subpath ? null : exports) : exports[key];
    const found = direct && pick(direct);
    if (found && /\.(scss|sass|css)$/.test(found)) {
      return join(folder, found);
    }
    for (const [pattern, entry] of Object.entries(exports)) {
      const [start, end] = pattern.split('*');
      if (end !== undefined && key.startsWith(start) && key.endsWith(end)) {
        const target = pick(entry)?.replace('*', key.slice(start.length, key.length - end.length));
        if (target) {
          return join(folder, target);
        }
      }
    }
  }
  if (!subpath) {
    const main = manifest?.sass ?? manifest?.style;
    return main ? join(folder, main) : null;
  }
  return null;
}

function inDependencies(url, folder, fromImport) {
  const parts = url.split('/');
  const length = url.startsWith('@') ? 2 : 1;
  const name = parts.slice(0, length).join('/');
  const subpath = parts.slice(length).join('/');
  for (let current = folder; ; current = dirname(current)) {
    const found = join(current, 'node_modules', name);
    if (existsSync(found)) {
      const entry = exported(found, subpath);
      const resolved =
        (entry && stylesheetAt(entry, fromImport)) ??
        stylesheetAt(subpath ? join(found, subpath) : join(found, 'index'), fromImport);
      if (resolved) {
        return resolved;
      }
    }
    if (dirname(current) === current) {
      return null;
    }
  }
}

function importerFor(entry, loaded) {
  const paths = includePaths(entry);
  return {
    canonicalize(url, context) {
      let found = null;
      if (url.startsWith('file:')) {
        found = stylesheetAt(fileURLToPath(url), context.fromImport);
      } else if (!/^[a-z][a-z+.-]+:/i.test(url)) {
        const bare = url.replace(/^~/, '');
        const from = context.containingUrl?.protocol === 'file:' ? fileURLToPath(context.containingUrl) : entry;
        found =
          paths.map((path) => stylesheetAt(join(path, bare), context.fromImport)).find(Boolean) ??
          inDependencies(bare, dirname(from), context.fromImport);
      }
      return found ? pathToFileURL(found) : null;
    },
    load(canonical) {
      const path = fileURLToPath(canonical);
      loaded.add(path);
      const extension = extname(path).toLowerCase();
      const syntax = extension === '.sass' ? 'indented' : extension === '.css' ? 'css' : 'scss';
      return { contents: textOf(path) ?? '', syntax, sourceMapUrl: canonical };
    },
  };
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeMappings(mappings) {
  let source = 0;
  let line = 0;
  let column = 0;
  return mappings.split(';').map((group) => {
    let generated = 0;
    return group
      .split(',')
      .filter(Boolean)
      .map((segment) => {
        const values = [];
        let value = 0;
        let shift = 0;
        for (const char of segment) {
          const digit = BASE64.indexOf(char);
          value += (digit & 31) << shift;
          if (digit & 32) {
            shift += 5;
          } else {
            values.push(value & 1 ? -(value >> 1) : value >> 1);
            value = 0;
            shift = 0;
          }
        }
        generated += values[0];
        source += values[1] ?? 0;
        line += values[2] ?? 0;
        column += values[3] ?? 0;
        return { generated, source, line, column };
      });
  });
}

function isOwn(path) {
  return path.startsWith(root + sep) && !path.includes(`${sep}node_modules${sep}`);
}

function isPartial(path) {
  return basename(path).startsWith('_');
}

async function compileScss(entry) {
  const loaded = new Set([entry]);
  const problems = [];
  const sass = sassFor(entry);
  const text = textOf(entry);
  if (!sass || text === null) {
    return { loaded, problems };
  }
  const importer = importerFor(entry, loaded);
  let result;
  try {
    result = sass.compileString(text, {
      url: pathToFileURL(entry),
      importer,
      importers: [importer],
      sourceMap: true,
      logger: sass.Logger?.silent ?? { warn() {}, debug() {} },
    });
  } catch (error) {
    const span = error.span;
    const url = span?.url?.protocol === 'file:' ? fileURLToPath(span.url) : null;
    const path = url && isOwn(url) ? url : entry;
    const own = url === path;
    const start = own ? { line: span.start.line + 1, column: span.start.column + 1 } : { line: 1, column: 1 };
    const end = own ? { line: span.end.line + 1, column: span.end.column + 1 } : start;
    const message = String(error.sassMessage ?? error.message).split('\n')[0];
    problems.push({
      ...problem(path, start, end, `${scssMessage(message)}${own || !url ? '' : ` (en ${basename(url)})`}`),
      undefinedName: UNDEFINED_NAME.test(message),
    });
    return { loaded, problems, failed: true };
  }
  const csstree = await cssTree('scss');
  const warnings = declarationWarnings(csstree, result.css);
  if (warnings.length) {
    const map = result.sourceMap;
    const lines = decodeMappings(map.mappings);
    for (const { start, message } of warnings) {
      const segment = lines[start.line - 1]?.findLast(({ generated }) => generated <= start.column - 1);
      const url = segment && map.sources[segment.source];
      if (!url?.startsWith('file:')) {
        continue;
      }
      const path = fileURLToPath(url);
      if (!isOwn(path)) {
        continue;
      }
      const written = textOf(path)?.split('\n')[segment.line] ?? '';
      const length = /^[^:;{}\s]*/.exec(written.slice(segment.column))?.[0].length || 1;
      const from = { line: segment.line + 1, column: segment.column + 1 };
      problems.push(problem(path, from, { line: from.line, column: from.column + length }, message, 'warning'));
    }
  }
  return { loaded, problems };
}

function scssMessage(message) {
  if (message.startsWith("Can't find stylesheet to import")) {
    return 'No se encuentra el archivo que se importa.';
  }
  const known = { variable: 'La variable no está definida.', mixin: 'El mixin no está definido.', function: 'La función no está definida.' };
  const undefinedKind = /^Undefined (variable|mixin|function)\./.exec(message)?.[1];
  if (undefinedKind) {
    return known[undefinedKind];
  }
  const expected = /^expected "(.+)"\.$/.exec(message)?.[1];
  return expected ? `Falta «${expected}».` : `Sass: ${message}`;
}

function withoutRepeated(problems) {
  const seen = new Map();
  for (const found of problems) {
    seen.set(JSON.stringify([found.path, found.line, found.column, found.message]), found);
  }
  return [...seen.values()];
}

async function compileAll(entries) {
  const results = new Map();
  for (const entry of entries) {
    results.set(entry, await compileScss(entry));
  }
  return results;
}

function scssProblems(results) {
  const imported = new Set();
  for (const [entry, { loaded }] of results) {
    for (const path of loaded) {
      if (path !== entry) {
        imported.add(path);
      }
    }
  }
  return withoutRepeated(
    [...results].flatMap(([entry, { problems }]) =>
      problems.filter((found) => !(found.undefinedName && found.path === entry && imported.has(entry))),
    ),
  );
}

function kindOf(path) {
  return /\.min\.css$/i.test(path) ? null : (/\.(html|css|scss)$/i.exec(path)?.[1].toLowerCase() ?? null);
}

async function checkFile(path, text) {
  const kind = kindOf(path);
  try {
    if (kind === 'html') {
      return await checkHtml(path, text);
    }
    return kind === 'css' ? await checkCss(path, text) : [];
  } catch (error) {
    process.stderr.write(`${path}: ${error.message}\n`);
    return [];
  }
}

async function checkProject(request) {
  ({ root, packages } = request);
  const found = [];
  const entries = [];
  for (const path of request.files) {
    if (kindOf(path) === 'scss') {
      if (!isPartial(path)) {
        entries.push(path);
      }
      continue;
    }
    const text = textOf(path);
    if (text !== null) {
      found.push(...(await checkFile(path, text)));
    }
  }
  if (entries.length) {
    found.push(...scssProblems(await compileAll(entries)));
  }
  process.stdout.write(`\n${JSON.stringify(found.map(({ undefinedName, ...each }) => each))}\n`);
}

function serve() {
  const documents = new Map();
  const entries = new Set();
  let results = null;
  let changed = new Set();
  let scheduled = false;
  let working = Promise.resolve();

  const send = (message) => {
    const body = JSON.stringify({ jsonrpc: '2.0', ...message });
    process.stdout.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
  };

  const publish = (uri, version, found) =>
    send({
      method: 'textDocument/publishDiagnostics',
      params: {
        uri,
        version,
        diagnostics: found.map(({ line, column, endLine, endColumn, message, severity }) => ({
          range: {
            start: { line: line - 1, character: column - 1 },
            end: { line: endLine - 1, character: endColumn - 1 },
          },
          message,
          severity: severity === 'error' ? 1 : 2,
        })),
      },
    });

  const update = async () => {
    scheduled = false;
    const touched = changed;
    changed = new Set();
    let styles = [];
    if ([...documents.values()].some(({ path }) => kindOf(path) === 'scss')) {
      for (const { path } of documents.values()) {
        if (kindOf(path) === 'scss' && !isPartial(path)) {
          entries.add(path);
        }
      }
      results ??= new Map();
      for (const entry of entries) {
        const known = results.get(entry);
        if (!known || known.failed || [...touched].some((path) => known.loaded.has(path))) {
          results.set(entry, await compileScss(entry));
        }
      }
      styles = scssProblems(results);
    }
    for (const [uri, { path, version }] of documents) {
      const found =
        kindOf(path) === 'scss'
          ? styles.filter((each) => each.path === path)
          : await checkFile(path, overlays.get(path));
      publish(uri, version, found);
    }
  };

  const schedule = (path) => {
    changed.add(path);
    if (!scheduled) {
      scheduled = true;
      setImmediate(() => {
        working = working.then(update).catch((error) => process.stderr.write(`${error.message}\n`));
      });
    }
  };

  const receive = ({ id, method, params }) => {
    const uri = params?.textDocument?.uri;
    if (method === 'initialize') {
      const options = params.initializationOptions;
      ({ root, packages } = options);
      for (const path of options.files) {
        if (kindOf(path) === 'scss' && !isPartial(path)) {
          entries.add(path);
        }
      }
      send({ id, result: { capabilities: { textDocumentSync: 2 } } });
    } else if (method === 'textDocument/didOpen') {
      const path = fileURLToPath(uri);
      documents.set(uri, { path, version: params.textDocument.version });
      overlays.set(path, params.textDocument.text);
      schedule(path);
    } else if (method === 'textDocument/didChange' && documents.has(uri)) {
      const document = documents.get(uri);
      document.version = params.textDocument.version;
      let text = overlays.get(document.path);
      for (const { range, text: inserted } of params.contentChanges) {
        text = range ? text.slice(0, offsetIn(text, range.start)) + inserted + text.slice(offsetIn(text, range.end)) : inserted;
      }
      overlays.set(document.path, text);
      schedule(document.path);
    } else if (method === 'textDocument/didClose' && documents.has(uri)) {
      const { path } = documents.get(uri);
      documents.delete(uri);
      overlays.delete(path);
      schedule(path);
    } else if (method === 'textDocument/didSave') {
      schedule(fileURLToPath(uri));
    } else if (method === 'workspace/didChangeWatchedFiles') {
      for (const change of params.changes) {
        const path = fileURLToPath(change.uri);
        angularFolders.clear();
        if (change.type === 3) {
          entries.delete(path);
          results?.delete(path);
        } else if (kindOf(path) === 'scss' && !isPartial(path)) {
          entries.add(path);
        }
        schedule(path);
      }
    } else if (method === 'shutdown') {
      send({ id, result: null });
    } else if (method === 'exit') {
      process.exit(0);
    }
  };

  let pending = Buffer.alloc(0);
  process.stdin.on('data', (chunk) => {
    pending = Buffer.concat([pending, chunk]);
    for (;;) {
      const header = pending.indexOf('\r\n\r\n');
      if (header < 0) {
        return;
      }
      const length = Number(/content-length:\s*(\d+)/i.exec(pending.subarray(0, header).toString())?.[1]);
      const end = header + 4 + length;
      if (pending.length < end) {
        return;
      }
      const body = pending.subarray(header + 4, end).toString();
      pending = pending.subarray(end);
      receive(JSON.parse(body));
    }
  });
  process.stdin.on('end', () => process.exit(0));
}

function offsetIn(text, { line, character }) {
  let at = 0;
  for (let each = 0; each < line; each += 1) {
    at = text.indexOf('\n', at) + 1;
  }
  return at + character;
}

if (process.argv[1] === '--check') {
  await checkProject(JSON.parse(readFileSync(process.argv[2], 'utf8')));
} else {
  serve();
}
