# BibliotecaYa

API REST para gestionar préstamos y devoluciones de una biblioteca universitaria.
Proyecto del curso **Construcción y Prueba de Software**.

## Reglas de negocio
- Máximo 3 préstamos activos por socio. Plazo: 7 días.
- Multa por retraso: S/ 0.50 por día, tope S/ 20. Con multa pendiente no se presta.

## Cómo ejecutarlo
```bash
npm install
npm start              # API en http://localhost:3000 (clave: header x-api-key: clave-demo)
npm test               # pruebas
npm run coverage       # pruebas + reporte de cobertura (carpeta coverage/)
npm run perf           # prueba de rendimiento
```

## Pruebas aplicadas (y dónde están)
| Tipo | Archivo |
|---|---|
| Diseño de casos (valores límite, particiones) | `tests/unit/fines.test.js`, `loanService.test.js` |
| Automatización con mocks | `tests/unit/loanService.test.js` |
| TDD | `tests/unit/fines.test.js` (commit de la prueba antes que `src/fines.js`) |
| Seguridad | `tests/api/api.test.js` (bloque "seguridad") |
| Rendimiento | `tests/perf/search-perf.js` |
| Usabilidad | `docs/usabilidad.md` + errores claros en `tests/api/api.test.js` |
| Cobertura y defectos | `npm run coverage`, `docs/defectos.md` |
| CI | `.github/workflows/ci.yml` |

## Para subirlo a GitHub (necesario para la demo del pipeline)
```bash
git init && git add . && git commit -m "BibliotecaYa"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/bibliotecaya.git
git push -u origin main
```
Luego abre la pestaña **Actions** del repositorio: ahí verás la ejecución del pipeline.
