import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

process.on('uncaughtException', (error) => {
  process.stderr.write(`${error.message ?? error}\n`);
  process.exit(1);
});

const config = resolve(process.argv[1]);
const fromProject = createRequire(join(dirname(config), 'package.json'));
const compilerPath = fromProject.resolve('@angular/compiler-cli');
const ts = createRequire(compilerPath)('typescript');
const { createCompilerHost, createProgram, readConfiguration } = await import(
  pathToFileURL(compilerPath)
);

const { rootNames, options, errors } = readConfiguration(config, { noEmit: true });
const found = errors.map((diagnostic) => described(diagnostic, 'angular'));
if (rootNames.length) {
  const host = createCompilerHost({ options });
  host.writeFile = () => {};
  const program = createProgram({ rootNames, options, host });
  const compiled = program.getTsProgram();
  for (const diagnostic of [
    ...program.getTsOptionDiagnostics(),
    ...compiled.getGlobalDiagnostics(),
    ...program.getTsSyntacticDiagnostics(),
    ...program.getTsSemanticDiagnostics(),
  ]) {
    found.push(described(diagnostic, 'typescript'));
  }
  for (const diagnostic of [
    ...program.getNgOptionDiagnostics(),
    ...program.getNgStructuralDiagnostics(),
    ...program.getNgSemanticDiagnostics(),
  ]) {
    found.push(described(diagnostic, 'angular'));
  }
}
process.stdout.write(`\n${JSON.stringify(found.filter(Boolean))}\n`);

function described(diagnostic, source) {
  if (diagnostic.category !== ts.DiagnosticCategory.Error) {
    return null;
  }
  const { file, start } = placeOf(diagnostic);
  const position = file ? file.getLineAndCharacterOfPosition(start ?? 0) : null;
  return {
    path: file ? resolve(dirname(config), file.fileName) : config,
    line: position ? position.line + 1 : 1,
    column: position ? position.character + 1 : 1,
    code: codeOf(diagnostic.code),
    message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
    source,
  };
}

function placeOf(diagnostic) {
  const { file, start, relatedInformation } = diagnostic;
  const written = !file || existsSync(resolve(dirname(config), file.fileName));
  return written ? diagnostic : (relatedInformation?.find((related) => related.file) ?? { file: undefined, start });
}

function codeOf(code) {
  const angular = /^-99(\d+)$/.exec(String(code));
  return angular ? `NG${angular[1]}` : `TS${code}`;
}
