import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

const zonaAdmin = ['src/pages/admin/**', 'src/components/features/admin/**', 'src/components/layout/Admin/**']
const zonaCliente = [
  'src/pages/cliente/**',
  'src/components/layout/Client/**',
  'src/components/features/cliente/**',
  'src/components/features/cheques/**',
]
const zonaCompartida = ['src/components/features/shared/**', 'src/components/features/solicitudes/**']
const zonaBase = ['src/components/ui/**']

const libreriasEnvueltas = [
  { name: 'react-select', message: 'Usar SelectSimple de components/ui.' },
  { name: 'react-day-picker', message: 'Usar SelectFechaSimple de components/ui.' },
]

const haciaAdmin = {
  regex: '(^|/)(admin|Admin)/',
  message: 'Esta zona no importa del admin: mover lo compartido a components/ui o features/shared.',
}
const haciaCliente = {
  regex: '(^|/)(cliente|Client|cheques)/',
  message: 'Esta zona no importa del cliente: mover lo compartido a components/ui o features/shared.',
}
const haciaApps = {
  regex: '(^|/)(pages|features|layout)(/|$)',
  message: 'La base no depende de páginas, features ni layouts.',
}

const imports = (...patrones) => [
  'error',
  { paths: libreriasEnvueltas, ...(patrones.length ? { patterns: patrones } : {}) },
]

const legadoDeteccionAdminPorUrl = [
  'src/components/features/shared/DocumentosLegajo/components/AccionistasSection/AccionistasSection.jsx',
  'src/components/features/shared/DocumentosLegajo/components/AgentesBolsaSection/AgentesBolsaSection.jsx',
  'src/components/features/shared/DocumentosLegajo/components/ApoderadosSection/ApoderadosSection.jsx',
  'src/components/features/shared/DocumentosLegajo/components/BolsaModal/BolsaModal.jsx',
  'src/components/features/shared/DocumentosLegajo/components/RepresentantesSection/RepresentantesSection.jsx',
  'src/components/features/shared/DocumentosLegajo/components/SocioAccionistaModal/SocioAccionistaModal.jsx',
  'src/components/features/shared/DocumentosLegajo/components/TerceroRelacionSection/TerceroRelacionSection.jsx',
  'src/components/features/shared/DocumentosLegajo/components/VincularUsuarioSection/VincularUsuarioSection.jsx',
  'src/components/features/shared/RepresentanteModal/RepresentanteModal.jsx',
]

const sintaxisUi = [
  {
    selector: "JSXAttribute[name.name='variant'][value.value='admin']",
    message: 'No hay variant="admin": el tema del panel sale de .admin-theme.',
  },
  {
    selector: "JSXAttribute[name.name='style'] Literal[value=/#[0-9a-fA-F]{3,8}|(rgb|hsl)a?\\(\\s*\\d/]",
    message: 'Color suelto en style: usar un token, var(--color-…).',
  },
  {
    selector: "JSXAttribute[name.name='style'] TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}|(rgb|hsl)a?\\(\\s*\\d/]",
    message: 'Color suelto en style: usar un token, var(--color-…).',
  },
  {
    selector: "CallExpression[callee.property.name='includes'][arguments.0.value='/admin']",
    message: 'No detectar el admin por la URL: estilos por .admin-theme y comportamiento por prop.',
  },
]
const sintaxisUiLegado = sintaxisUi.slice(0, -1)

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.browser,
        // Inyectada por vite.config.js (define) a partir de package.json.
        __APP_VERSION__: 'readonly',
      },
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    ignores: zonaBase,
    rules: { 'no-restricted-imports': imports() },
  },
  { files: zonaAdmin, rules: { 'no-restricted-imports': imports(haciaCliente) } },
  { files: zonaCliente, rules: { 'no-restricted-imports': imports(haciaAdmin) } },
  { files: zonaCompartida, rules: { 'no-restricted-imports': imports(haciaAdmin, haciaCliente) } },
  { files: zonaBase, rules: { 'no-restricted-imports': ['error', { patterns: [haciaApps] }] } },
  {
    files: ['src/**/*.jsx'],
    ignores: legadoDeteccionAdminPorUrl,
    rules: { 'no-restricted-syntax': ['error', ...sintaxisUi] },
  },
  { files: legadoDeteccionAdminPorUrl, rules: { 'no-restricted-syntax': ['error', ...sintaxisUiLegado] } },
])
