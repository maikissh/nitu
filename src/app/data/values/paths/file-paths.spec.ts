import {
  stemLength,
  fileName,
  isAbsolutePath,
  isPathInside,
  parentFolder,
  isSamePath,
  joinPath,
  normalizePath,
} from './file-paths';

describe('isAbsolutePath', () => {
  it('accepts Linux and Windows absolute paths', () => {
    for (const path of ['/', '/home/ana', 'C:\\code', 'c:/code', '\\\\server\\share']) {
      expect(isAbsolutePath(path)).toBe(true);
    }
  });

  it('rejects empty and relative paths', () => {
    for (const path of ['', '  ', 'code', './code', 'C:', 'C:code']) {
      expect(isAbsolutePath(path)).toBe(false);
    }
  });
});

describe('normalizePath', () => {
  it('cleans Linux paths', () => {
    expect(normalizePath('/home//ana/./my app/')).toBe('/home/ana/my app');
    expect(normalizePath('/')).toBe('/');
  });

  it('keeps a backslash that is part of a Linux name', () => {
    expect(normalizePath('/home/a\\b')).toBe('/home/a\\b');
  });

  it('cleans Windows paths', () => {
    expect(normalizePath('c:/Users//Ana\\.\\code\\')).toBe('C:\\Users\\Ana\\code');
    expect(normalizePath('C:\\')).toBe('C:\\');
    expect(normalizePath('\\\\server\\share\\app\\')).toBe('\\\\server\\share\\app');
  });
});

describe('isSamePath', () => {
  it('tells apart Linux paths that differ in case', () => {
    expect(isSamePath('/code/app/', '/code/app')).toBe(true);
    expect(isSamePath('/code/App', '/code/app')).toBe(false);
  });

  it('ignores case and separators in Windows paths', () => {
    expect(isSamePath('C:\\Code\\App', 'c:/code/app/')).toBe(true);
    expect(isSamePath('C:\\code\\app', 'D:\\code\\app')).toBe(false);
  });
});

describe('isPathInside', () => {
  it('finds what hangs from a Linux folder', () => {
    expect(isPathInside('/code/app/src', '/code/app')).toBe(true);
    expect(isPathInside('/code', '/')).toBe(true);
    expect(isPathInside('/code/app', '/code/app/')).toBe(false);
    expect(isPathInside('/code/apple', '/code/app')).toBe(false);
    expect(isPathInside('/code/app/../other', '/code/app')).toBe(false);
  });

  it('finds what hangs from a Windows folder', () => {
    expect(isPathInside('c:/code/app/src', 'C:\\Code\\App')).toBe(true);
    expect(isPathInside('C:\\code', 'C:\\')).toBe(true);
    expect(isPathInside('C:\\code\\apple', 'C:\\code\\app')).toBe(false);
  });
});

describe('joinPath', () => {
  it('adds a relative path with the separator of the folder', () => {
    expect(joinPath('/code', 'src/main.ts')).toBe('/code/src/main.ts');
    expect(joinPath('/', 'a b.ts')).toBe('/a b.ts');
    expect(joinPath('C:\\code', 'src\\main.ts')).toBe('C:\\code\\src\\main.ts');
    expect(joinPath('C:\\', 'a.ts')).toBe('C:\\a.ts');
  });
});

describe('fileName', () => {
  it('keeps the last part of a Linux or a Windows path', () => {
    expect(fileName('/home/ana/web/')).toBe('web');
    expect(fileName('C:\\code\\mi web')).toBe('mi web');
    expect(fileName('c:/code/web')).toBe('web');
  });

  it('keeps the whole root', () => {
    expect(fileName('/')).toBe('/');
    expect(fileName('C:\\')).toBe('C:\\');
  });
});

describe('parentFolder', () => {
  it('drops the last name of Linux and Windows paths', () => {
    expect(parentFolder('/code/src/a.ts')).toBe('/code/src');
    expect(parentFolder('C:\\code\\a.ts')).toBe('C:\\code');
  });
});

describe('stemLength', () => {
  it('counts the name up to its extension', () => {
    expect(stemLength('tsconfig.spec.json')).toBe('tsconfig.spec'.length);
    expect(stemLength('LICENSE')).toBe(7);
    expect(stemLength('.env')).toBe(4);
  });
});
