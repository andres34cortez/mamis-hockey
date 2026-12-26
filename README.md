# Mamis Hockey

Demo local de gestión de equipos, socias y cobranzas con datos ficticios. No procesa dinero ni envía mensajes. La interfaz institucional permite modificar y restablecer la demo sin autenticación. Usar solo en un entorno local.

## Desarrollo

Usar Node.js 22.18+ o 24 con npm.

```sh
npm ci
npm run dev
```

Abrir [la aplicación local](http://127.0.0.1:3000). Ejecutar `npm test` para las pruebas y `npm run build` para verificar la compilación.

## Datos locales

La aplicación guarda los movimientos y la configuración en `~/.mamis-hockey/`, fuera del repositorio. El acceso privado queda deshabilitado hasta configurar una clave en ese directorio. En macOS o Linux se puede crear una clave nueva sin sobrescribir la existente con este comando.

```sh
node -e 'const fs=require("node:fs"),dir=require("node:os").homedir()+"/.mamis-hockey"; fs.mkdirSync(dir,{recursive:true,mode:0o700}); fs.writeFileSync(dir+"/acceso.txt",require("node:crypto").randomBytes(32).toString("hex"),{flag:"wx",mode:0o600})'
```

No compartir ni versionar ese directorio.
