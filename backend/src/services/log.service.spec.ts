import { LogService } from './log.service';

describe('LogService', () => {
  test('redacta contraseñas, JWT y cabeceras en mensajes y trazas', () => {
    const originalLevel = process.env.LOG_LEVEL;
    process.env.LOG_LEVEL = 'info';
    const output: string[] = [];
    const write = jest.spyOn(process.stdout, 'write').mockImplementation(((chunk: string | Uint8Array) => {
      output.push(String(chunk));
      return true;
    }) as typeof process.stdout.write);
    try {
      const logs = new LogService();
      logs.error('auth.test', 8, 'password=secreto Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secret.signature', 'token: abc.def.ghi');
      const texto = output.join('');
      expect(texto).not.toContain('secreto');
      expect(texto).not.toContain('eyJhbGciOiJIUzI1NiJ9.secret.signature');
      expect(texto).not.toContain('abc.def.ghi');
      expect(texto).toContain('[REDACTADO]');
      expect(texto).toContain('usuario_id');
      expect(texto).toContain('fecha_hora');
    } finally {
      write.mockRestore();
      if (originalLevel === undefined) delete process.env.LOG_LEVEL;
      else process.env.LOG_LEVEL = originalLevel;
    }
  });
});
