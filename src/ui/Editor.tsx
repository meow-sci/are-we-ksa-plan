import { Button, Download, Popup } from './kit'
import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Play, Download as DownloadIcon, RotateCcw } from 'lucide-react'
import { keys, decode, type Files } from '../core/catalog'
import { catalog } from '../core/plan'

export default function Editor({
  draft,
  setDraft,
  apply,
  files,
  defaults,
  initial,
}: {
  initial: keyof Files
  draft: Files
  setDraft: React.Dispatch<React.SetStateAction<Files>>
  apply: (f: Files) => void
  files: Files
  defaults: Files
}) {
  const [key, choose] = useState<keyof Files>(initial)
  const [error, fail] = useState('')
  const [restore, confirmRestore] = useState(false)
  const [revision, reload] = useState(0)
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let active = true,
      dispose: (() => void) | undefined
    import('./monaco')
      .then(({ mount }) => {
        if (active && host.current)
          dispose = mount(host.current, key, draft[key], (s) => setDraft((old) => ({ ...old, [key]: s })))
      })
      .catch((e) => fail(String(e)))
    return () => {
      active = false
      dispose?.()
    }
  }, [key, revision])
  let message = '',
    valid = false
  try {
    const c = decode(draft)
    const rows = catalog(c, { levels: c.research.presets[0].levels })
    message =
      'Valid · ' +
      c.parts.length +
      ' parts · ' +
      rows.filter((r) => r.status === 'Feasible').length +
      '/' +
      rows.length +
      ' feasible in ' +
      c.research.presets[0].name
    valid = true
  } catch (e) {
    message = (e as Error).message
  }
  return (
    <section className="panel editing">
      {restore && (
        <Popup label="Restore defaults" close={() => confirmRestore(false)}>
          <div className="popup">
            <h2>Restore defaults?</h2>
            <p>Replace all drafts and saved files with the committed data and reset the scenario.</p>
            <div className="row">
              <Button className="outline" onPress={() => confirmRestore(false)}>
                Cancel
              </Button>
              <Button className="primary push" onPress={() => apply(defaults)}>
                Restore defaults
              </Button>
            </div>
          </div>
        </Popup>
      )}
      <div className="row files">
        {keys.map((k) => (
          <Button key={k} onPress={() => choose(k)} aria-pressed={key === k}>
            {k}.yaml{draft[k] !== files[k] ? ' *' : ''}
          </Button>
        ))}
      </div>
      {error ? (
        <>
          <p>{error}</p>
          <textarea
            aria-label="YAML source"
            value={draft[key]}
            onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
          />
        </>
      ) : (
        <div className="editor" ref={host} />
      )}
      <div className={valid ? 'ok row' : 'warn'} role="status">
        {valid && <CheckCircle2 size={16} />}
        {message}
      </div>
      <p>
        Apply saves all files in this browser and restarts the scenario. Drafts stay in memory until reload.
        Ctrl+Space shows suggestions.
      </p>
      <div className="row files">
        <Button className="outline" onPress={() => confirmRestore(true)}>
          <RotateCcw size={14} />
          Restore defaults
        </Button>
        <Button
          className="outline"
          isDisabled={draft[key] === files[key]}
          onPress={() => {
            setDraft({ ...draft, [key]: files[key] })
            reload(revision + 1)
          }}
        >
          Discard file edits
        </Button>
        <Download file={key + '.yaml'} content={draft[key]}>
          <DownloadIcon size={14} />
          Download file
        </Download>
        <Button className="primary push" isDisabled={!valid} onPress={() => apply(draft)}>
          <Play size={15} />
          Apply & regenerate
        </Button>
      </div>
    </section>
  )
}
