import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js'
import 'monaco-editor/esm/vs/basic-languages/yaml/yaml.contribution.js'
import 'monaco-editor/esm/vs/editor/contrib/hover/browser/hoverContribution.js'
import 'monaco-editor/esm/vs/editor/contrib/suggest/browser/suggestController.js'
import 'monaco-editor/esm/vs/editor/contrib/find/browser/findController.js'
import 'monaco-editor/esm/vs/editor/contrib/folding/browser/folding.js'
import Worker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker'
import YAMLWorker from 'monaco-yaml/yaml.worker.js?worker'
import { configureMonacoYaml, type JSONSchema } from 'monaco-yaml'
import { keys, schemas, type Files } from '../core/catalog'

self.MonacoEnvironment = {
  getWorker: (_id: string, label: string) => (label === 'yaml' ? new YAMLWorker() : new Worker()),
}
configureMonacoYaml(monaco, {
  enableSchemaRequest: false,
  validate: true,
  completion: true,
  hover: true,
  schemas: keys.map((k) => ({
    uri: 'inmemory://schemas/' + k + '.schema.json',
    fileMatch: ['**/' + k + '.yaml'],
    schema: schemas[k] as JSONSchema,
  })),
})
export function mount(host: HTMLElement, key: keyof Files, text: string, change: (s: string) => void) {
  const model = monaco.editor.createModel(text, 'yaml', monaco.Uri.parse('file:///catalog/' + key + '.yaml'))
  const editor = monaco.editor.create(host, {
    model,
    theme: 'vs-dark',
    fontSize: 14,
    automaticLayout: true,
    autoIndent: 'none',
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    tabSize: 2,
    wordWrap: 'on',
    padding: { top: 14 },
  })
  const listener = model.onDidChangeContent(() => change(model.getValue()))
  return () => {
    listener.dispose()
    editor.dispose()
    model.dispose()
  }
}
