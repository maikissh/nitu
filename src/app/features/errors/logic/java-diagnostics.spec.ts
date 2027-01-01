import {
  Mirror,
  declaresSpringBoot,
  isJavaBuildFile,
  isJavaSource,
  placeDiagnostics,
  toJavaErrors,
  toMirror,
} from './java-diagnostics';

const where: Mirror = {
  root: '/code/mi app',
  mirror: '/cache/java/1/mirror',
  modules: [
    { folder: '/code/mi app', buildFile: '/code/mi app/pom.xml' },
    { folder: '/code/mi app/api', buildFile: '/code/mi app/api/build.gradle' },
  ],
};
const range = { start: { line: 4, character: 2 }, end: { line: 4, character: 9 } };

describe('java diagnostics', () => {
  it('tells the Java sources and the build files apart', () => {
    expect(isJavaSource('/a/A.java')).toBe(true);
    expect(isJavaSource('/a/A.javax')).toBe(false);
    for (const file of ['pom.xml', 'a/build.gradle', 'C:\\a\\build.gradle.kts']) {
      expect(isJavaBuildFile(file)).toBe(true);
    }
    expect(isJavaBuildFile('a/mypom.xml')).toBe(false);
    expect(declaresSpringBoot("id 'org.springframework.boot' version '4.2.1'")).toBe(true);
    expect(declaresSpringBoot('<groupId>org.example</groupId>')).toBe(false);
  });

  it('keeps the separator when the project is the root of a drive', () => {
    const drive = { root: 'D:\\', mirror: 'C:\\cache\\mirror', modules: [] };

    expect(toMirror(drive, 'D:\\src\\A.java')).toBe('C:\\cache\\mirror\\src\\A.java');
    const placed = placeDiagnostics(drive, 'file:///C:/cache/mirror/src/A.java', [
      { range, message: 'Roto en C:\\cache\\mirror\\src', severity: 1 },
    ])!;
    expect(placed.path).toBe('D:\\src\\A.java');
    expect(placed.diagnostics[0].message).toBe('Roto en D:\\src');
  });

  it('names the files of the project however a server of Windows writes the copy', () => {
    const windows = { root: 'C:\\Ana García\\mi app', mirror: 'C:\\Ana García\\datos\\mirror', modules: [] };
    const told = (uri: string, message: string) => placeDiagnostics(windows, uri, [{ range, message }])!;
    const uri = 'file:///c%3A/ana%20garc%C3%ADa/datos/mirror/src/A.java';
    const messages: [string, string][] = [
      ['En c:\\ana garcía\\datos\\mirror\\src', 'En C:\\Ana García\\mi app\\src'],
      ['En C:/Ana García/datos/mirror/src', 'En C:/Ana García/mi app/src'],
      [
        'En file:///C:/Ana%20Garc%C3%ADa/datos/mirror/src',
        'En file:///C:/Ana%20Garc%C3%ADa/mi%20app/src',
      ],
      ['En file:/C:/Ana%20García/datos/mirror', 'En file:/C:/Ana%20Garc%C3%ADa/mi%20app'],
    ];

    for (const [written, wanted] of messages) {
      expect(told(uri, written).diagnostics[0].message).toBe(wanted);
    }
    expect(told(uri, '').path).toBe('C:\\Ana García\\mi app\\src\\A.java');
    expect(told('file:///c:/ANA%20GARC%C3%8DA/mi%20app/src/A.java', '').path).toBe(
      'C:\\Ana García\\mi app\\src\\A.java',
    );
    expect(placeDiagnostics(windows, 'file:///C:/other/A.java', [])).toBeNull();
  });

  it('brings the diagnostics of the copy back to the project and keeps only errors', () => {
    expect(toMirror(where, '/code/mi app/src/A.java')).toBe('/cache/java/1/mirror/src/A.java');
    const placed = placeDiagnostics(where, 'file:///cache/java/1/mirror/src/A%20b.java', [
      { range, message: 'Roto en /cache/java/1/mirror/src', severity: 1, code: '16777233' },
      { range, message: 'Sin usar', severity: 2 },
    ])!;

    expect(toJavaErrors(placed)).toEqual([
      {
        path: '/code/mi app/src/A b.java',
        line: 5,
        column: 3,
        code: '',
        message: 'Roto en /code/mi app/src',
        severity: 'error',
        source: 'java',
      },
    ]);
  });

  it('puts an error of a whole project on the first line of its build file', () => {
    const at = (uri: string) =>
      toJavaErrors(placeDiagnostics(where, uri, [{ range, message: 'Sin dependencias' }])!)[0];

    expect(at('file:///cache/java/1/mirror/')).toMatchObject({ path: '/code/mi app/pom.xml', line: 1 });
    expect(at('file:///cache/java/1/mirror/api')).toMatchObject({
      path: '/code/mi app/api/build.gradle',
      line: 1,
    });
    expect(at('file:///cache/java/1/mirror/api/build.gradle')).toMatchObject({ line: 5 });
  });

  it('ignores what is outside the copy', () => {
    expect(placeDiagnostics(where, 'file:///home/x/.m2/a.jar', [])).toBeNull();
    expect(placeDiagnostics(where, 'jdt://contents/A.class', [])).toBeNull();
  });
});
